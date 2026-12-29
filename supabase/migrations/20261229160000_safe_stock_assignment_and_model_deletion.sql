-- Preserve assignment history while allowing an administrator to remove an
-- assignment from operational views and, when safe, delete its model.
BEGIN;

ALTER TABLE public.stock_assignments
  ALTER COLUMN stock_model_id DROP NOT NULL,
  ADD COLUMN IF NOT EXISTS deleted_at timestamptz,
  ADD COLUMN IF NOT EXISTS deleted_by uuid
    REFERENCES public.profiles(id)
    ON UPDATE RESTRICT
    ON DELETE RESTRICT;

DO $$
BEGIN
  ALTER TABLE public.stock_assignments
    DROP CONSTRAINT IF EXISTS stock_assignments_deletion_state_check;
  ALTER TABLE public.stock_assignments
    ADD CONSTRAINT stock_assignments_deletion_state_check
    CHECK (
      (
        deleted_at IS NULL
        AND deleted_by IS NULL
        AND stock_model_id IS NOT NULL
      )
      OR (
        deleted_at IS NOT NULL
        AND deleted_by IS NOT NULL
        AND stock_model_id IS NULL
      )
    );
END;
$$;

DROP INDEX IF EXISTS public.uq_stock_assignments_active_equipment;
CREATE UNIQUE INDEX uq_stock_assignments_active_equipment
  ON public.stock_assignments(equipment_id)
  WHERE equipment_id IS NOT NULL
    AND ended_at IS NULL
    AND deleted_at IS NULL;

CREATE INDEX IF NOT EXISTS idx_stock_assignments_model_operational
  ON public.stock_assignments(stock_model_id)
  WHERE deleted_at IS NULL;

CREATE TABLE IF NOT EXISTS public.stock_assignment_deletion_archive (
  assignment_id uuid PRIMARY KEY
    REFERENCES public.stock_assignments(id)
    ON UPDATE RESTRICT
    ON DELETE RESTRICT,
  deleted_at timestamptz NOT NULL,
  deleted_by uuid NOT NULL
    REFERENCES public.profiles(id)
    ON UPDATE RESTRICT
    ON DELETE RESTRICT,
  assignment_snapshot jsonb NOT NULL,
  model_snapshot jsonb NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT stock_assignment_deletion_archive_snapshot_check
    CHECK (
      jsonb_typeof(assignment_snapshot) = 'object'
      AND jsonb_typeof(model_snapshot) = 'object'
    )
);

ALTER TABLE public.stock_assignment_deletion_archive ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS stock_assignment_deletion_archive_admin_read
  ON public.stock_assignment_deletion_archive;
CREATE POLICY stock_assignment_deletion_archive_admin_read
  ON public.stock_assignment_deletion_archive
  FOR SELECT
  TO authenticated
  USING (
    EXISTS (
      SELECT 1
      FROM public.profiles p
      WHERE p.id = auth.uid()
        AND p.is_active IS TRUE
        AND p.archived_at IS NULL
        AND p.role = 'admin'
    )
  );

REVOKE ALL ON public.stock_assignment_deletion_archive
  FROM PUBLIC, anon, authenticated, service_role;
GRANT SELECT ON public.stock_assignment_deletion_archive TO authenticated;
GRANT SELECT, INSERT ON public.stock_assignment_deletion_archive TO service_role;

CREATE OR REPLACE FUNCTION public.prevent_stock_assignment_tombstone_mutation()
RETURNS trigger
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = public, pg_temp
AS $$
BEGIN
  IF TG_OP = 'DELETE' THEN
    RAISE EXCEPTION USING
      ERRCODE = '55000',
      MESSAGE = CASE
        WHEN TG_TABLE_NAME = 'stock_assignment_deletion_archive'
          THEN 'Stock assignment deletion archives are append-only'
        ELSE 'Stock assignments cannot be physically deleted; use the audited tombstone operation'
      END;
  END IF;

  IF TG_OP = 'INSERT' THEN
    IF NEW.deleted_at IS NOT NULL OR NEW.deleted_by IS NOT NULL THEN
      RAISE EXCEPTION USING
        ERRCODE = '55000',
        MESSAGE = 'Stock assignments must be created with a model and cannot be inserted as tombstones';
    END IF;
    RETURN NEW;
  END IF;

  IF OLD.deleted_at IS NOT NULL AND NEW IS DISTINCT FROM OLD THEN
    RAISE EXCEPTION USING
      ERRCODE = '55000',
      MESSAGE = 'A deleted stock assignment tombstone is immutable';
  END IF;

  IF OLD.deleted_at IS NULL AND NEW.deleted_at IS NOT NULL THEN
    IF NEW.deleted_by IS NULL OR NEW.stock_model_id IS NOT NULL
       OR (NEW.status = 'assigned' AND NEW.ended_at IS NULL)
       OR NEW.archive_return_status = 'pending'
       OR (NEW.equipment_id IS NOT NULL AND NEW.ended_at IS NULL)
       OR NOT EXISTS (
         SELECT 1
         FROM public.profiles p
         WHERE p.id = NEW.deleted_by
           AND p.role = 'admin'
           AND p.is_active IS TRUE
           AND p.archived_at IS NULL
       )
       OR NOT EXISTS (
         SELECT 1
         FROM public.stock_assignment_deletion_archive archive
         WHERE archive.assignment_id = OLD.id
           AND archive.deleted_at = NEW.deleted_at
           AND archive.deleted_by = NEW.deleted_by
       ) THEN
      RAISE EXCEPTION USING
        ERRCODE = '55000',
        MESSAGE = 'A valid audited archive is required before removing an assignment';
    END IF;
  END IF;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS stock_assignments_tombstone_guard
  ON public.stock_assignments;
CREATE TRIGGER stock_assignments_tombstone_guard
  BEFORE INSERT OR UPDATE OR DELETE ON public.stock_assignments
  FOR EACH ROW
  EXECUTE FUNCTION public.prevent_stock_assignment_tombstone_mutation();

DROP TRIGGER IF EXISTS stock_assignments_no_truncate
  ON public.stock_assignments;
CREATE TRIGGER stock_assignments_no_truncate
  BEFORE TRUNCATE ON public.stock_assignments
  FOR EACH STATEMENT
  EXECUTE FUNCTION public.prevent_stock_history_mutation();

DROP TRIGGER IF EXISTS stock_assignment_deletion_archive_immutable
  ON public.stock_assignment_deletion_archive;
CREATE TRIGGER stock_assignment_deletion_archive_immutable
  BEFORE UPDATE OR DELETE ON public.stock_assignment_deletion_archive
  FOR EACH ROW
  EXECUTE FUNCTION public.prevent_stock_assignment_tombstone_mutation();

DROP TRIGGER IF EXISTS stock_assignment_deletion_archive_no_truncate
  ON public.stock_assignment_deletion_archive;
CREATE TRIGGER stock_assignment_deletion_archive_no_truncate
  BEFORE TRUNCATE ON public.stock_assignment_deletion_archive
  FOR EACH STATEMENT
  EXECUTE FUNCTION public.prevent_stock_history_mutation();

DO $$
BEGIN
  IF to_regprocedure(
    'public.assign_stock_equipment_core(uuid,uuid,uuid,text,text,timestamp with time zone,uuid)'
  ) IS NULL THEN
    ALTER FUNCTION public.assign_stock_equipment(
      uuid, uuid, uuid, text, text, timestamptz, uuid
    ) RENAME TO assign_stock_equipment_core;
  END IF;

  IF to_regprocedure(
    'public.return_stock_equipment_core(uuid,text,text,text,text,timestamp with time zone,uuid)'
  ) IS NULL THEN
    ALTER FUNCTION public.return_stock_equipment(
      uuid, text, text, text, text, timestamptz, uuid
    ) RENAME TO return_stock_equipment_core;
  END IF;

  IF to_regprocedure(
    'public.reassign_stock_equipment_core(uuid,uuid,uuid,text,text,timestamp with time zone,uuid)'
  ) IS NULL THEN
    ALTER FUNCTION public.reassign_stock_equipment(
      uuid, uuid, uuid, text, text, timestamptz, uuid
    ) RENAME TO reassign_stock_equipment_core;
  END IF;

  IF to_regprocedure(
    'public.reconcile_stock_assignment_core(uuid,uuid,uuid)'
  ) IS NULL THEN
    ALTER FUNCTION public.reconcile_stock_assignment(uuid, uuid, uuid)
      RENAME TO reconcile_stock_assignment_core;
  END IF;
END;
$$;

CREATE OR REPLACE FUNCTION public.resolve_stock_actor(
  p_service_actor_id uuid DEFAULT NULL
)
RETURNS uuid
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_actor_id uuid;
  v_role text;
BEGIN
  IF auth.role() = 'authenticated' THEN
    v_actor_id := auth.uid();

    IF p_service_actor_id IS NOT NULL
       AND p_service_actor_id IS DISTINCT FROM v_actor_id THEN
      RAISE EXCEPTION USING
        ERRCODE = '42501',
        MESSAGE = 'The supplied actor does not match the authenticated user';
    END IF;
  ELSIF auth.role() = 'service_role' THEN
    v_actor_id := p_service_actor_id;

    IF v_actor_id IS NULL THEN
      RAISE EXCEPTION USING
        ERRCODE = '42501',
        MESSAGE = 'A service-role operation requires an explicit actor';
    END IF;
  ELSE
    RAISE EXCEPTION USING
      ERRCODE = '42501',
      MESSAGE = 'Authentication is required';
  END IF;

  SELECT p.role
  INTO v_role
  FROM public.profiles p
  WHERE p.id = v_actor_id
    AND p.is_active IS TRUE
    AND p.archived_at IS NULL;

  IF NOT FOUND OR v_role IS DISTINCT FROM 'admin' THEN
    RAISE EXCEPTION USING
      ERRCODE = '42501',
      MESSAGE = 'Stock write access is restricted to active administrators';
  END IF;

  RETURN v_actor_id;
END;
$$;

CREATE OR REPLACE FUNCTION public.assign_stock_equipment(
  p_equipment_id uuid,
  p_collaborator_id uuid,
  p_subsidiary_id uuid,
  p_location text DEFAULT NULL,
  p_comment text DEFAULT NULL,
  p_assigned_at timestamptz DEFAULT clock_timestamp(),
  p_actor_id uuid DEFAULT NULL
)
RETURNS uuid
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_actor_id uuid := public.resolve_stock_actor(p_actor_id);
  v_collaborator public.profiles%ROWTYPE;
BEGIN
  SELECT p.*
  INTO v_collaborator
  FROM public.profiles p
  WHERE p.id = p_collaborator_id
    AND p.is_active IS TRUE
    AND p.archived_at IS NULL
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION USING
      ERRCODE = '23503',
      MESSAGE = 'The collaborator is inactive, archived, or does not exist';
  END IF;

  RETURN public.assign_stock_equipment_core(
    p_equipment_id,
    p_collaborator_id,
    p_subsidiary_id,
    p_location,
    p_comment,
    p_assigned_at,
    v_actor_id
  );
END;
$$;

CREATE OR REPLACE FUNCTION public.return_stock_equipment(
  p_assignment_id uuid,
  p_return_condition text,
  p_new_status text,
  p_location text DEFAULT NULL,
  p_comment text DEFAULT NULL,
  p_returned_at timestamptz DEFAULT clock_timestamp(),
  p_actor_id uuid DEFAULT NULL
)
RETURNS uuid
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_actor_id uuid := public.resolve_stock_actor(p_actor_id);
  v_equipment_id uuid;
  v_locked_equipment_id uuid;
  v_assignment public.stock_assignments%ROWTYPE;
BEGIN
  SELECT a.equipment_id
  INTO v_equipment_id
  FROM public.stock_assignments a
  WHERE a.id = p_assignment_id;

  IF NOT FOUND THEN
    RAISE EXCEPTION USING ERRCODE = '23503', MESSAGE = 'Assignment does not exist';
  END IF;

  IF v_equipment_id IS NOT NULL THEN
    SELECT e.id
    INTO v_locked_equipment_id
    FROM public.stock_equipments e
    WHERE e.id = v_equipment_id
    FOR UPDATE;
  END IF;

  SELECT a.*
  INTO v_assignment
  FROM public.stock_assignments a
  WHERE a.id = p_assignment_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION USING ERRCODE = '23503', MESSAGE = 'Assignment does not exist';
  END IF;
  IF v_assignment.equipment_id IS DISTINCT FROM v_equipment_id THEN
    RAISE EXCEPTION USING
      ERRCODE = '40001',
      MESSAGE = 'Assignment equipment changed during return; retry after reconciliation';
  END IF;
  IF v_assignment.deleted_at IS NOT NULL THEN
    RAISE EXCEPTION USING ERRCODE = '55000', MESSAGE = 'Deleted assignments cannot be returned';
  END IF;

  RETURN public.return_stock_equipment_core(
    p_assignment_id,
    p_return_condition,
    p_new_status,
    p_location,
    p_comment,
    p_returned_at,
    v_actor_id
  );
END;
$$;

CREATE OR REPLACE FUNCTION public.reassign_stock_equipment(
  p_assignment_id uuid,
  p_new_collaborator_id uuid,
  p_new_subsidiary_id uuid,
  p_location text DEFAULT NULL,
  p_comment text DEFAULT NULL,
  p_reassigned_at timestamptz DEFAULT clock_timestamp(),
  p_actor_id uuid DEFAULT NULL
)
RETURNS uuid
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_actor_id uuid := public.resolve_stock_actor(p_actor_id);
  v_source_user_id uuid;
  v_source_equipment_id uuid;
  v_profile_id uuid;
  v_equipment_id uuid;
  v_locked_equipment_id uuid;
  v_assignment public.stock_assignments%ROWTYPE;
  v_collaborator public.profiles%ROWTYPE;
BEGIN
  SELECT a.user_id, a.equipment_id
  INTO v_source_user_id, v_source_equipment_id
  FROM public.stock_assignments a
  WHERE a.id = p_assignment_id;

  IF NOT FOUND THEN
    RAISE EXCEPTION USING ERRCODE = '23503', MESSAGE = 'Assignment does not exist';
  END IF;

  FOR v_profile_id IN
    SELECT p.id
    FROM public.profiles p
    WHERE p.id IN (v_source_user_id, p_new_collaborator_id)
    ORDER BY p.id
  LOOP
    PERFORM 1
    FROM public.profiles p
    WHERE p.id = v_profile_id
    FOR UPDATE;
  END LOOP;

  SELECT p.*
  INTO v_collaborator
  FROM public.profiles p
  WHERE p.id = p_new_collaborator_id
    AND p.is_active IS TRUE
    AND p.archived_at IS NULL;

  IF NOT FOUND THEN
    RAISE EXCEPTION USING
      ERRCODE = '23503',
      MESSAGE = 'The new collaborator is inactive, archived, or does not exist';
  END IF;

  IF v_source_equipment_id IS NOT NULL THEN
    SELECT e.id
    INTO v_locked_equipment_id
    FROM public.stock_equipments e
    WHERE e.id = v_source_equipment_id
    FOR UPDATE;
  END IF;

  SELECT a.*
  INTO v_assignment
  FROM public.stock_assignments a
  WHERE a.id = p_assignment_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION USING ERRCODE = '23503', MESSAGE = 'Assignment does not exist';
  END IF;
  IF v_assignment.user_id IS DISTINCT FROM v_source_user_id
     OR v_assignment.equipment_id IS DISTINCT FROM v_source_equipment_id THEN
    RAISE EXCEPTION USING
      ERRCODE = '40001',
      MESSAGE = 'Assignment changed during reassignment; retry the operation';
  END IF;
  IF v_assignment.deleted_at IS NOT NULL THEN
    RAISE EXCEPTION USING ERRCODE = '55000', MESSAGE = 'Deleted assignments cannot be reassigned';
  END IF;

  RETURN public.reassign_stock_equipment_core(
    p_assignment_id,
    p_new_collaborator_id,
    p_new_subsidiary_id,
    p_location,
    p_comment,
    p_reassigned_at,
    v_actor_id
  );
END;
$$;

CREATE OR REPLACE FUNCTION public.reconcile_stock_assignment(
  p_assignment_id uuid,
  p_equipment_id uuid,
  p_actor_id uuid DEFAULT NULL
)
RETURNS uuid
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_actor_id uuid := public.resolve_stock_actor(p_actor_id);
  v_assignment public.stock_assignments%ROWTYPE;
BEGIN
  IF p_assignment_id IS NULL OR p_equipment_id IS NULL THEN
    RAISE EXCEPTION USING
      ERRCODE = '22004',
      MESSAGE = 'Assignment and equipment are required';
  END IF;

  PERFORM 1
  FROM public.stock_equipments e
  WHERE e.id = p_equipment_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION USING ERRCODE = '23503', MESSAGE = 'Physical equipment does not exist';
  END IF;

  SELECT a.*
  INTO v_assignment
  FROM public.stock_assignments a
  WHERE a.id = p_assignment_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION USING ERRCODE = '23503', MESSAGE = 'Assignment does not exist';
  END IF;
  IF v_assignment.deleted_at IS NOT NULL THEN
    RAISE EXCEPTION USING ERRCODE = '55000', MESSAGE = 'Deleted assignments cannot be reconciled';
  END IF;

  RETURN public.reconcile_stock_assignment_core(
    p_assignment_id,
    p_equipment_id,
    v_actor_id
  );
END;
$$;

CREATE OR REPLACE FUNCTION public.delete_stock_assignment_with_audit(
  p_assignment_id uuid,
  p_physical_return_confirmed boolean DEFAULT false,
  p_return_condition text DEFAULT NULL,
  p_new_status text DEFAULT NULL,
  p_location text DEFAULT NULL,
  p_actor_id uuid DEFAULT NULL
)
RETURNS uuid
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_actor_id uuid := public.resolve_stock_actor(p_actor_id);
  v_assignment public.stock_assignments%ROWTYPE;
  v_model public.stock_models%ROWTYPE;
  v_equipment_id uuid;
  v_locked_equipment_id uuid;
  v_assignment_before jsonb;
  v_assignment_after_return jsonb;
  v_deleted_at timestamptz := clock_timestamp();
  v_equipment_location text;
  v_is_active boolean;
BEGIN
  IF p_assignment_id IS NULL THEN
    RAISE EXCEPTION USING ERRCODE = '22004', MESSAGE = 'An assignment is required';
  END IF;

  SELECT a.equipment_id
  INTO v_equipment_id
  FROM public.stock_assignments a
  WHERE a.id = p_assignment_id;

  IF v_equipment_id IS NOT NULL THEN
    SELECT e.id
    INTO v_locked_equipment_id
    FROM public.stock_equipments e
    WHERE e.id = v_equipment_id
    FOR UPDATE;
  END IF;

  SELECT a.*
  INTO v_assignment
  FROM public.stock_assignments a
  WHERE a.id = p_assignment_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION USING ERRCODE = '23503', MESSAGE = 'Assignment does not exist';
  END IF;
  IF v_assignment.equipment_id IS DISTINCT FROM v_equipment_id THEN
    RAISE EXCEPTION USING
      ERRCODE = '40001',
      MESSAGE = 'Assignment equipment changed during deletion; retry after reconciliation';
  END IF;
  IF v_assignment.deleted_at IS NOT NULL THEN
    RAISE EXCEPTION USING ERRCODE = '55000', MESSAGE = 'Assignment has already been deleted';
  END IF;
  IF v_assignment.stock_model_id IS NULL THEN
    RAISE EXCEPTION USING ERRCODE = '23503', MESSAGE = 'Assignment has no linked model';
  END IF;

  SELECT sm.*
  INTO v_model
  FROM public.stock_models sm
  WHERE sm.id = v_assignment.stock_model_id;

  IF NOT FOUND THEN
    RAISE EXCEPTION USING ERRCODE = '23503', MESSAGE = 'Assignment model does not exist';
  END IF;

  v_assignment_before := to_jsonb(v_assignment);
  v_is_active := v_assignment.status = 'assigned' AND v_assignment.ended_at IS NULL;

  IF v_assignment.archive_return_status = 'pending'
     AND v_assignment.equipment_id IS NULL THEN
    RAISE EXCEPTION USING
      ERRCODE = '55000',
      MESSAGE = 'This legacy assignment has no linked physical equipment and is awaiting reconciliation; link it to a verified item before recording a return or deleting it';
  END IF;

  IF v_is_active THEN
    IF p_physical_return_confirmed IS DISTINCT FROM TRUE THEN
      RAISE EXCEPTION USING
        ERRCODE = '55000',
        MESSAGE = 'Confirm the physical return before deleting an active assignment';
    END IF;
    IF v_assignment.equipment_id IS NULL THEN
      RAISE EXCEPTION USING
        ERRCODE = '55000',
        MESSAGE = 'This active legacy assignment is not linked to physical equipment; reconcile it before deletion';
    END IF;
    IF p_return_condition IS NULL
       OR p_return_condition NOT IN ('new', 'excellent', 'good', 'fair', 'poor', 'broken') THEN
      RAISE EXCEPTION USING ERRCODE = '22023', MESSAGE = 'A valid return condition is required';
    END IF;
    IF p_new_status IS NULL
       OR p_new_status NOT IN ('available', 'maintenance', 'out_of_service', 'retired', 'lost') THEN
      RAISE EXCEPTION USING ERRCODE = '22023', MESSAGE = 'A valid returned equipment status is required';
    END IF;

    SELECT e.location
    INTO v_equipment_location
    FROM public.stock_equipments e
    WHERE e.id = v_assignment.equipment_id;

    PERFORM public.return_stock_equipment(
      p_assignment_id => p_assignment_id,
      p_return_condition => p_return_condition,
      p_new_status => p_new_status,
      p_location => COALESCE(NULLIF(btrim(p_location), ''), v_equipment_location),
      p_comment => 'Affectation supprimée après restitution physique',
      p_returned_at => v_deleted_at,
      p_actor_id => v_actor_id
    );

    UPDATE public.stock_assignments
    SET archive_return_status = 'returned'
    WHERE id = p_assignment_id
      AND archive_return_status = 'pending';

    SELECT a.*
    INTO v_assignment
    FROM public.stock_assignments a
    WHERE a.id = p_assignment_id;
  ELSE
    IF v_assignment.equipment_id IS NOT NULL AND v_assignment.ended_at IS NULL THEN
      RAISE EXCEPTION USING
        ERRCODE = '55000',
        MESSAGE = 'Archived assignment has no recorded physical return; confirm and record its return before deletion';
    END IF;

    IF v_assignment.archive_return_status = 'pending' THEN
      RAISE EXCEPTION USING
        ERRCODE = '55000',
        MESSAGE = 'This assignment is awaiting a recorded physical return; complete the return first';
    END IF;

    IF v_assignment.equipment_id IS NOT NULL
       AND EXISTS (
         SELECT 1
         FROM public.stock_equipments e
         WHERE e.id = v_assignment.equipment_id
           AND e.operational_status = 'assigned'
       )
       AND NOT EXISTS (
         SELECT 1
         FROM public.stock_assignments active
         WHERE active.equipment_id = v_assignment.equipment_id
           AND active.id <> v_assignment.id
           AND active.deleted_at IS NULL
           AND active.status = 'assigned'
           AND active.ended_at IS NULL
       ) THEN
      RAISE EXCEPTION USING
        ERRCODE = '55000',
        MESSAGE = 'Equipment remains assigned; reconcile or return it separately before deleting this archived assignment';
    END IF;
  END IF;

  v_assignment_after_return := to_jsonb(v_assignment);

  INSERT INTO public.stock_assignment_deletion_archive (
    assignment_id,
    deleted_at,
    deleted_by,
    assignment_snapshot,
    model_snapshot
  )
  VALUES (
    p_assignment_id,
    v_deleted_at,
    v_actor_id,
    jsonb_build_object(
      'before_deletion', v_assignment_before,
      'after_return', v_assignment_after_return
    ),
    to_jsonb(v_model)
  );

  UPDATE public.stock_assignments
  SET stock_model_id = NULL,
      deleted_at = v_deleted_at,
      deleted_by = v_actor_id,
      updated_at = v_deleted_at
  WHERE id = p_assignment_id;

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
    'stock_assignment',
    p_assignment_id,
    'stock_assignment_deleted',
    v_actor_id,
    v_assignment_before,
    jsonb_build_object(
      'deleted_at', v_deleted_at,
      'deleted_by', v_actor_id,
      'history_retained', true,
      'documents_retained', true
    ),
    'Stock assignment removed from operational views; immutable history retained',
    jsonb_build_object('model_id', v_model.id)
  );

  RETURN p_assignment_id;
END;
$$;

CREATE OR REPLACE FUNCTION public.prevent_stock_model_delete_with_dependencies()
RETURNS trigger
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = public, pg_temp
AS $$
BEGIN
  IF EXISTS (
    SELECT 1
    FROM public.stock_assignments a
    WHERE a.stock_model_id = OLD.id
  ) THEN
    RAISE EXCEPTION USING
      ERRCODE = '23503',
      MESSAGE = 'Stock model still has active, archived, or unprocessed assignment dependencies';
  END IF;

  IF EXISTS (
    SELECT 1
    FROM public.stock_equipments e
    WHERE e.model_id = OLD.id
       OR e.legacy_model_id = OLD.id
  ) THEN
    RAISE EXCEPTION USING
      ERRCODE = '23503',
      MESSAGE = 'Stock model still has physical equipment dependencies';
  END IF;

  RETURN OLD;
END;
$$;

DROP TRIGGER IF EXISTS stock_models_delete_dependency_guard
  ON public.stock_models;
CREATE TRIGGER stock_models_delete_dependency_guard
  BEFORE DELETE ON public.stock_models
  FOR EACH ROW
  EXECUTE FUNCTION public.prevent_stock_model_delete_with_dependencies();

CREATE OR REPLACE FUNCTION public.delete_stock_model_if_unused(
  p_model_id uuid,
  p_actor_id uuid DEFAULT NULL
)
RETURNS uuid
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_actor_id uuid := public.resolve_stock_actor(p_actor_id);
  v_model public.stock_models%ROWTYPE;
BEGIN
  IF p_model_id IS NULL THEN
    RAISE EXCEPTION USING ERRCODE = '22004', MESSAGE = 'A stock model is required';
  END IF;

  SELECT sm.*
  INTO v_model
  FROM public.stock_models sm
  WHERE sm.id = p_model_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION USING ERRCODE = '23503', MESSAGE = 'Stock model does not exist';
  END IF;

  IF EXISTS (
    SELECT 1 FROM public.stock_assignments a WHERE a.stock_model_id = p_model_id
  ) THEN
    RAISE EXCEPTION USING
      ERRCODE = '23503',
      MESSAGE = 'Delete or resolve every active and archived assignment before deleting this model';
  END IF;

  IF EXISTS (
    SELECT 1
    FROM public.stock_equipments e
    WHERE e.model_id = p_model_id
       OR e.legacy_model_id = p_model_id
  ) THEN
    RAISE EXCEPTION USING
      ERRCODE = '23503',
      MESSAGE = 'This model cannot be deleted while physical equipment remains linked; no equipment or movement history was removed';
  END IF;

  INSERT INTO public.stock_logs (
    entity_type,
    entity_id,
    action,
    actor_id,
    old_values,
    description,
    metadata
  )
  VALUES (
    'stock_model',
    v_model.id,
    'stock_model_deleted',
    v_actor_id,
    to_jsonb(v_model),
    'Unused stock model deleted',
    jsonb_build_object('physical_dependencies', 0, 'assignment_dependencies', 0)
  );

  DELETE FROM public.stock_models
  WHERE id = p_model_id;

  RETURN p_model_id;
END;
$$;

REVOKE ALL ON FUNCTION public.prevent_stock_assignment_tombstone_mutation()
  FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.prevent_stock_model_delete_with_dependencies()
  FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.prevent_stock_assignment_tombstone_mutation()
  TO service_role;
GRANT EXECUTE ON FUNCTION public.prevent_stock_model_delete_with_dependencies()
  TO service_role;
REVOKE ALL ON FUNCTION public.assign_stock_equipment_core(
  uuid, uuid, uuid, text, text, timestamptz, uuid
) FROM PUBLIC, anon, authenticated, service_role;
REVOKE ALL ON FUNCTION public.return_stock_equipment_core(
  uuid, text, text, text, text, timestamptz, uuid
) FROM PUBLIC, anon, authenticated, service_role;
REVOKE ALL ON FUNCTION public.reassign_stock_equipment_core(
  uuid, uuid, uuid, text, text, timestamptz, uuid
) FROM PUBLIC, anon, authenticated, service_role;
REVOKE ALL ON FUNCTION public.reconcile_stock_assignment_core(
  uuid, uuid, uuid
) FROM PUBLIC, anon, authenticated, service_role;
REVOKE ALL ON FUNCTION public.assign_stock_equipment(
  uuid, uuid, uuid, text, text, timestamptz, uuid
) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.return_stock_equipment(
  uuid, text, text, text, text, timestamptz, uuid
) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.reassign_stock_equipment(
  uuid, uuid, uuid, text, text, timestamptz, uuid
) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.reconcile_stock_assignment(uuid, uuid, uuid)
  FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.delete_stock_assignment_with_audit(
  uuid, boolean, text, text, text, uuid
) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.delete_stock_model_if_unused(uuid, uuid)
  FROM PUBLIC, anon, authenticated;

GRANT EXECUTE ON FUNCTION public.delete_stock_assignment_with_audit(
  uuid, boolean, text, text, text, uuid
) TO service_role;
GRANT EXECUTE ON FUNCTION public.delete_stock_model_if_unused(uuid, uuid)
  TO service_role;
GRANT EXECUTE ON FUNCTION public.assign_stock_equipment(
  uuid, uuid, uuid, text, text, timestamptz, uuid
) TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.return_stock_equipment(
  uuid, text, text, text, text, timestamptz, uuid
) TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.reassign_stock_equipment(
  uuid, uuid, uuid, text, text, timestamptz, uuid
) TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.reconcile_stock_assignment(uuid, uuid, uuid)
  TO authenticated, service_role;

COMMIT;
