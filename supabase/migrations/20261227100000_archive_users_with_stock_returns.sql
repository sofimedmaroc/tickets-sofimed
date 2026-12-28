-- Archive a collaborator and record physical stock returns atomically.
-- No profile, assignment, equipment, movement, or history row is deleted.

BEGIN;

ALTER TABLE public.profiles
  ADD COLUMN IF NOT EXISTS archived_at timestamptz,
  ADD COLUMN IF NOT EXISTS archived_by uuid
    REFERENCES public.profiles(id)
    ON UPDATE RESTRICT
    ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS archive_reason text;

ALTER TABLE public.stock_assignments
  ADD COLUMN IF NOT EXISTS archive_return_status text NOT NULL DEFAULT 'not_applicable';

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1
    FROM pg_constraint
    WHERE conrelid = 'public.stock_assignments'::regclass
      AND conname = 'stock_assignments_archive_return_status_check'
  ) THEN
    ALTER TABLE public.stock_assignments
      ADD CONSTRAINT stock_assignments_archive_return_status_check
      CHECK (archive_return_status IN ('not_applicable', 'pending', 'returned'));
  END IF;
END;
$$;

CREATE OR REPLACE FUNCTION public.prevent_assignment_to_inactive_collaborator()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_is_active boolean;
BEGIN
  IF NEW.status = 'assigned' AND NEW.ended_at IS NULL THEN
    SELECT p.is_active
    INTO v_is_active
    FROM public.profiles p
    WHERE p.id = NEW.user_id
    FOR KEY SHARE;

    IF NOT FOUND OR v_is_active IS DISTINCT FROM TRUE THEN
      RAISE EXCEPTION USING
        ERRCODE = '23503',
        MESSAGE = 'The collaborator is inactive or does not exist';
    END IF;
  END IF;

  RETURN NEW;
END;
$$;

REVOKE ALL ON FUNCTION public.prevent_assignment_to_inactive_collaborator()
  FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.prevent_assignment_to_inactive_collaborator()
  TO service_role;

DROP TRIGGER IF EXISTS stock_assignments_active_collaborator_check
  ON public.stock_assignments;
CREATE TRIGGER stock_assignments_active_collaborator_check
  BEFORE INSERT OR UPDATE OF user_id, status, ended_at
  ON public.stock_assignments
  FOR EACH ROW
  EXECUTE FUNCTION public.prevent_assignment_to_inactive_collaborator();

CREATE OR REPLACE FUNCTION public.prevent_archived_profile_reactivation()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
BEGIN
  IF OLD.archived_at IS NOT NULL
     AND (
       NEW.archived_at IS DISTINCT FROM OLD.archived_at
       OR NEW.is_active IS TRUE
     ) THEN
    RAISE EXCEPTION USING
      ERRCODE = '55000',
      MESSAGE = 'An archived collaborator cannot be reactivated or unarchived';
  END IF;

  RETURN NEW;
END;
$$;

REVOKE ALL ON FUNCTION public.prevent_archived_profile_reactivation()
  FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.prevent_archived_profile_reactivation()
  TO service_role;

DROP TRIGGER IF EXISTS profiles_prevent_archive_reactivation
  ON public.profiles;
CREATE TRIGGER profiles_prevent_archive_reactivation
  BEFORE UPDATE OF is_active, archived_at
  ON public.profiles
  FOR EACH ROW
  EXECUTE FUNCTION public.prevent_archived_profile_reactivation();

CREATE OR REPLACE FUNCTION public.archive_stock_user(
  p_user_id uuid,
  p_archive_reason text,
  p_return_items jsonb DEFAULT '[]'::jsonb,
  p_actor_id uuid DEFAULT NULL
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_actor_id uuid := public.resolve_stock_actor(p_actor_id);
  v_profile public.profiles%ROWTYPE;
  v_item jsonb;
  v_assignment_id uuid;
  v_return_condition text;
  v_next_status text;
  v_location text;
  v_comment text;
  v_returned_count integer := 0;
  v_pending_count integer := 0;
  v_active_assignment_count integer := 0;
  v_archived_now boolean := false;
  v_effective_at timestamptz := clock_timestamp();
BEGIN
  IF p_user_id IS NULL THEN
    RAISE EXCEPTION USING ERRCODE = '22004', MESSAGE = 'A collaborator is required';
  END IF;

  IF jsonb_typeof(p_return_items) IS DISTINCT FROM 'array' THEN
    RAISE EXCEPTION USING ERRCODE = '22023', MESSAGE = 'Return items must be a JSON array';
  END IF;

  SELECT p.*
  INTO v_profile
  FROM public.profiles p
  WHERE p.id = p_user_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION USING ERRCODE = '23503', MESSAGE = 'Collaborator does not exist';
  END IF;

  IF v_profile.archived_at IS NULL THEN
    IF v_profile.account_status IS DISTINCT FROM 'approved' THEN
      RAISE EXCEPTION USING
        ERRCODE = '55000',
        MESSAGE = 'Only an approved collaborator can be archived';
    END IF;
    IF p_archive_reason IS NULL OR length(btrim(p_archive_reason)) = 0 THEN
      RAISE EXCEPTION USING ERRCODE = '22004', MESSAGE = 'An archive reason is required';
    END IF;
    IF length(btrim(p_archive_reason)) > 1000 THEN
      RAISE EXCEPTION USING ERRCODE = '22023', MESSAGE = 'Archive reason cannot exceed 1000 characters';
    END IF;
    IF p_user_id = v_actor_id THEN
      RAISE EXCEPTION USING ERRCODE = '42501', MESSAGE = 'An administrator cannot archive their own account';
    END IF;
    IF v_profile.role = 'admin' AND (
      SELECT count(*) FROM public.profiles
      WHERE role = 'admin' AND is_active IS TRUE AND archived_at IS NULL
    ) <= 1 THEN
      RAISE EXCEPTION USING ERRCODE = '55000', MESSAGE = 'The last active administrator cannot be archived';
    END IF;

    UPDATE public.profiles
    SET is_active = FALSE,
        archived_at = v_effective_at,
        archived_by = v_actor_id,
        archive_reason = btrim(p_archive_reason),
        updated_at = v_effective_at
    WHERE id = p_user_id;

    PERFORM 1
    FROM public.stock_equipments e
    JOIN public.stock_assignments a ON a.equipment_id = e.id
    WHERE a.user_id = p_user_id
      AND a.status = 'assigned'
      AND a.ended_at IS NULL
    ORDER BY e.id
    FOR UPDATE OF e;

    UPDATE public.stock_assignments
    SET archive_return_status = 'pending'
    WHERE user_id = p_user_id
      AND status = 'assigned'
      AND ended_at IS NULL;

    v_archived_now := true;
  ELSIF p_archive_reason IS NOT NULL AND length(btrim(p_archive_reason)) > 0 THEN
    RAISE EXCEPTION USING ERRCODE = '55000', MESSAGE = 'Collaborator is already archived';
  END IF;

  SELECT count(*)::integer
  INTO v_active_assignment_count
  FROM public.stock_assignments a
  WHERE a.user_id = p_user_id
    AND a.status = 'assigned'
    AND a.ended_at IS NULL;

  FOR v_item IN SELECT value FROM jsonb_array_elements(p_return_items)
  LOOP
    IF jsonb_typeof(v_item) IS DISTINCT FROM 'object'
       OR jsonb_typeof(v_item -> 'assignment_id') IS DISTINCT FROM 'string'
       OR jsonb_typeof(v_item -> 'physically_returned') IS DISTINCT FROM 'boolean'
       OR (v_item ->> 'physically_returned') IS DISTINCT FROM 'true'
       OR jsonb_typeof(v_item -> 'condition') IS DISTINCT FROM 'string'
       OR jsonb_typeof(v_item -> 'next_status') IS DISTINCT FROM 'string' THEN
      RAISE EXCEPTION USING
        ERRCODE = '22023',
        MESSAGE = 'Each returned item must include an assignment, physical confirmation, condition and status';
    END IF;

    v_assignment_id := (v_item ->> 'assignment_id')::uuid;
    v_return_condition := NULLIF(btrim(v_item ->> 'condition'), '');
    v_next_status := v_item ->> 'next_status';
    v_location := NULLIF(btrim(v_item ->> 'location'), '');
    v_comment := NULLIF(btrim(v_item ->> 'comment'), '');

    IF v_return_condition IS NULL
       OR v_return_condition NOT IN ('new', 'excellent', 'good', 'fair', 'poor', 'broken') THEN
      RAISE EXCEPTION USING ERRCODE = '22023', MESSAGE = 'A valid return condition is required';
    END IF;

    IF v_next_status NOT IN ('available', 'maintenance', 'out_of_service', 'retired') THEN
      RAISE EXCEPTION USING ERRCODE = '22023', MESSAGE = 'Invalid return status';
    END IF;

    IF v_return_condition = 'broken' AND v_next_status = 'available' THEN
      RAISE EXCEPTION USING ERRCODE = '22023', MESSAGE = 'Broken equipment cannot be returned as available';
    END IF;

    IF NOT EXISTS (
      SELECT 1
      FROM public.stock_assignments a
      WHERE a.id = v_assignment_id
        AND a.user_id = p_user_id
        AND a.status = 'assigned'
        AND a.ended_at IS NULL
        AND a.archive_return_status = 'pending'
        AND a.equipment_id IS NOT NULL
    ) THEN
      RAISE EXCEPTION USING
        ERRCODE = '55000',
        MESSAGE = 'Return item is not an active physical assignment awaiting restitution';
    END IF;

    PERFORM public.return_stock_equipment(
      p_assignment_id => v_assignment_id,
      p_return_condition => v_return_condition,
      p_new_status => v_next_status,
      p_location => v_location,
      p_comment => v_comment,
      p_returned_at => v_effective_at,
      p_actor_id => v_actor_id
    );

    UPDATE public.stock_assignments
    SET archive_return_status = 'returned'
    WHERE id = v_assignment_id
      AND ended_at IS NOT NULL;
    IF NOT FOUND THEN
      RAISE EXCEPTION USING ERRCODE = '55000', MESSAGE = 'Returned assignment could not be recorded';
    END IF;

    v_returned_count := v_returned_count + 1;
  END LOOP;

  SELECT count(*)::integer
  INTO v_pending_count
  FROM public.stock_assignments a
  WHERE a.user_id = p_user_id
    AND a.archive_return_status = 'pending';

  INSERT INTO public.stock_logs (
    entity_type,
    entity_id,
    action,
    actor_id,
    old_values,
    new_values,
    description,
    metadata
  )
  VALUES (
    'profile',
    p_user_id,
    CASE WHEN v_archived_now THEN 'user_archived' ELSE 'user_archive_returns_recorded' END,
    v_actor_id,
    jsonb_build_object('is_active', v_profile.is_active, 'archived_at', v_profile.archived_at),
    jsonb_build_object(
      'is_active', false,
      'archived_at', COALESCE(v_profile.archived_at, v_effective_at),
      'returned_count', v_returned_count,
      'pending_count', v_pending_count
    ),
    CASE WHEN v_archived_now THEN 'Collaborator archived' ELSE 'Archived collaborator restitution recorded' END,
    jsonb_build_object(
      'reason', COALESCE(v_profile.archive_reason, NULLIF(btrim(p_archive_reason), '')),
      'active_assignments_before_returns', v_active_assignment_count
    )
  );

  RETURN jsonb_build_object(
    'user_id', p_user_id,
    'archived_at', COALESCE(v_profile.archived_at, v_effective_at),
    'archived_now', v_archived_now,
    'returned_count', v_returned_count,
    'pending_count', v_pending_count
  );
END;
$$;

REVOKE ALL ON FUNCTION public.archive_stock_user(uuid, text, jsonb, uuid)
  FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.archive_stock_user(uuid, text, jsonb, uuid)
  TO service_role;

COMMIT;
