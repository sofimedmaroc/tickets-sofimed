-- Lets administrators select any tracking step directly while keeping the audited,
-- atomic transition. Only the authorization rule differs from 23_ticket_workflow_participants.sql.
BEGIN;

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
    (actor.role = 'admin' AND
      p_new_status IN ('open', 'pending', 'in_progress', 'resolved', 'closed') AND
      p_new_status IS DISTINCT FROM p_expected_status) OR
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

COMMIT;
