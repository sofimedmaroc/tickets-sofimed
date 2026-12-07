-- Atomic ticket workflow transitions and audited participant management.
BEGIN;

ALTER TABLE public.tickets
  ADD COLUMN IF NOT EXISTS participants jsonb NOT NULL DEFAULT '[]'::jsonb;

CREATE OR REPLACE FUNCTION public.transition_ticket_with_history(
  p_ticket_id uuid,
  p_expected_status text,
  p_new_status text,
  p_actor_id uuid,
  p_resolution_notes text DEFAULT NULL
)
RETURNS SETOF public.tickets
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  actor public.profiles%ROWTYPE;
  current_ticket public.tickets%ROWTYPE;
  result_ticket public.tickets%ROWTYPE;
  changed_at timestamptz;
BEGIN
  SELECT * INTO actor FROM public.profiles WHERE id = p_actor_id;
  IF NOT FOUND THEN RAISE EXCEPTION 'Actor not found'; END IF;

  SELECT * INTO current_ticket
  FROM public.tickets
  WHERE id = p_ticket_id
  FOR UPDATE;

  IF NOT FOUND OR current_ticket.status IS DISTINCT FROM p_expected_status THEN
    RETURN;
  END IF;
  changed_at := clock_timestamp();

  IF NOT (
    (actor.role = 'admin' AND (
      (p_expected_status = 'open' AND p_new_status = 'pending') OR
      (p_expected_status = 'pending' AND p_new_status = 'in_progress') OR
      (p_expected_status = 'in_progress' AND p_new_status = 'resolved') OR
      (p_expected_status = 'processing' AND p_new_status = 'resolved')
    )) OR
    (current_ticket.created_by = p_actor_id AND
      p_expected_status = 'resolved' AND p_new_status = 'closed')
  ) THEN
    RAISE EXCEPTION 'Unauthorized ticket status transition';
  END IF;

  UPDATE public.tickets
  SET status = p_new_status,
      updated_at = changed_at,
      resolved_at = CASE WHEN p_new_status = 'resolved' THEN changed_at ELSE resolved_at END,
      closed_at = CASE WHEN p_new_status = 'closed' THEN changed_at ELSE closed_at END,
      resolution_notes = CASE
        WHEN p_new_status = 'resolved' AND NULLIF(trim(p_resolution_notes), '') IS NOT NULL
          THEN trim(p_resolution_notes)
        ELSE resolution_notes
      END
  WHERE id = p_ticket_id
  RETURNING * INTO result_ticket;

  INSERT INTO public.logs (
    action, entity_type, entity_id, user_id, user_email, user_role,
    changes, description, category, metadata, created_at
  )
  VALUES (
    'ticket_status_transition', 'ticket', p_ticket_id, actor.id, actor.email, actor.role,
    jsonb_build_object('status', jsonb_build_object('old', p_expected_status, 'new', p_new_status)),
    'Ticket status changed', 'tickets',
    jsonb_build_object('actor_name', COALESCE(NULLIF(actor.full_name, ''), actor.email)),
    changed_at
  );

  RETURN NEXT result_ticket;
END;
$$;

CREATE OR REPLACE FUNCTION public.manage_ticket_participant(
  p_ticket_id uuid,
  p_type text,
  p_value text,
  p_actor_id uuid,
  p_operation text
)
RETURNS boolean
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  actor public.profiles%ROWTYPE;
  current_ticket public.tickets%ROWTYPE;
  current_participants jsonb;
  updated_participants jsonb;
  changed_at timestamptz;
  already_present boolean;
BEGIN
  SELECT * INTO actor FROM public.profiles WHERE id = p_actor_id;
  IF NOT FOUND OR actor.role <> 'admin' THEN
    RAISE EXCEPTION 'Only administrators can manage ticket participants';
  END IF;
  IF p_type IS NULL OR p_type NOT IN ('user', 'department', 'subsidiary') OR
     p_operation IS NULL OR p_operation NOT IN ('add', 'remove') OR
     NULLIF(trim(p_value), '') IS NULL THEN
    RAISE EXCEPTION 'Invalid participant operation';
  END IF;

  SELECT * INTO current_ticket FROM public.tickets WHERE id = p_ticket_id FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'Ticket not found'; END IF;
  changed_at := clock_timestamp();

  IF p_type = 'user' THEN
    IF p_value !~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$' THEN
      RAISE EXCEPTION 'Invalid participant user';
    END IF;
    IF p_operation = 'add' AND NOT EXISTS (
      SELECT 1 FROM public.profiles WHERE id = p_value::uuid AND is_active IS TRUE
    ) THEN
      RAISE EXCEPTION 'Participant user not found or inactive';
    END IF;
    IF p_operation = 'remove' AND current_ticket.created_by = p_value::uuid THEN
      RAISE EXCEPTION 'The ticket creator cannot be removed';
    END IF;
  ELSIF p_operation = 'add' AND p_type = 'department' AND NOT EXISTS (
    SELECT 1 FROM public.profiles WHERE department = p_value AND is_active IS TRUE
  ) THEN
    RAISE EXCEPTION 'Participant department not found';
  ELSIF p_operation = 'add' AND p_type = 'subsidiary' AND NOT EXISTS (
    SELECT 1 FROM public.profiles WHERE subsidiary = p_value AND is_active IS TRUE
  ) THEN
    RAISE EXCEPTION 'Participant subsidiary not found';
  END IF;

  current_participants := CASE
    WHEN jsonb_typeof(current_ticket.participants) = 'array' THEN current_ticket.participants
    ELSE '[]'::jsonb
  END;
  already_present := current_participants @>
    jsonb_build_array(jsonb_build_object('type', p_type, 'value', p_value));

  IF (p_operation = 'add' AND already_present) OR
     (p_operation = 'remove' AND NOT already_present) THEN
    RETURN true;
  END IF;

  IF p_operation = 'add' THEN
    updated_participants := current_participants || jsonb_build_array(
      jsonb_build_object(
        'type', p_type,
        'value', p_value,
        'added_by', actor.id,
        'added_at', changed_at
      )
    );
  ELSE
    SELECT COALESCE(jsonb_agg(participant), '[]'::jsonb)
    INTO updated_participants
    FROM jsonb_array_elements(current_participants) AS participant
    WHERE participant->>'type' IS DISTINCT FROM p_type
       OR participant->>'value' IS DISTINCT FROM p_value;
  END IF;

  UPDATE public.tickets
  SET participants = updated_participants, updated_at = changed_at
  WHERE id = p_ticket_id;

  INSERT INTO public.logs (
    action, entity_type, entity_id, user_id, user_email, user_role,
    description, category, metadata, created_at
  )
  VALUES (
    CASE WHEN p_operation = 'add' THEN 'participant_added' ELSE 'participant_removed' END,
    'ticket', p_ticket_id, actor.id, actor.email, actor.role,
    'Ticket participant ' || p_operation || ': ' || p_type,
    'tickets',
    jsonb_build_object(
      'participant_type', p_type,
      'participant_value', p_value,
      'ticket_id', p_ticket_id,
      'actor_name', COALESCE(NULLIF(actor.full_name, ''), actor.email)
    ),
    changed_at
  );

  RETURN true;
END;
$$;

REVOKE ALL ON FUNCTION public.transition_ticket_with_history(uuid, text, text, uuid, text)
  FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.transition_ticket_with_history(uuid, text, text, uuid, text)
  TO service_role;
REVOKE ALL ON FUNCTION public.manage_ticket_participant(uuid, text, text, uuid, text)
  FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.manage_ticket_participant(uuid, text, text, uuid, text)
  TO service_role;

COMMIT;
