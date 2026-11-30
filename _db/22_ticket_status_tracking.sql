-- Apply before deploying the ticket status tracking changes.
BEGIN;

ALTER TABLE public.tickets DROP CONSTRAINT IF EXISTS tickets_status_check;
ALTER TABLE public.tickets ADD CONSTRAINT tickets_status_check
  CHECK (status IN ('open', 'in_progress', 'processing', 'pending', 'resolved', 'closed', 'cancelled'));

-- Status changes must go through the server action and its atomic audit function.
CREATE OR REPLACE FUNCTION public.prevent_direct_ticket_status_update()
RETURNS trigger LANGUAGE plpgsql SET search_path = public AS $$
BEGIN
  IF NEW.status IS DISTINCT FROM OLD.status AND auth.role() = 'authenticated' THEN
    RAISE EXCEPTION 'Ticket status changes must be performed by the server';
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS prevent_direct_ticket_status_update ON public.tickets;
CREATE TRIGGER prevent_direct_ticket_status_update
  BEFORE UPDATE OF status ON public.tickets
  FOR EACH ROW EXECUTE FUNCTION public.prevent_direct_ticket_status_update();

CREATE OR REPLACE FUNCTION public.transition_ticket_with_history(
  p_ticket_id uuid, p_expected_status text, p_new_status text,
  p_actor_id uuid, p_resolution_notes text DEFAULT NULL
)
RETURNS SETOF public.tickets
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  actor public.profiles%ROWTYPE;
  current_ticket public.tickets%ROWTYPE;
  result_ticket public.tickets%ROWTYPE;
  changed_at timestamptz := clock_timestamp();
BEGIN
  SELECT * INTO actor FROM public.profiles WHERE id = p_actor_id;
  IF NOT FOUND THEN RAISE EXCEPTION 'Actor not found'; END IF;

  SELECT * INTO current_ticket FROM public.tickets WHERE id = p_ticket_id FOR UPDATE;
  IF NOT FOUND OR current_ticket.status IS DISTINCT FROM p_expected_status THEN
    RETURN;
  END IF;

  IF (
    (actor.role = 'admin' AND (
      (p_expected_status = 'open' AND p_new_status = 'in_progress') OR
      (p_expected_status = 'in_progress' AND p_new_status = 'processing') OR
      (p_expected_status = 'processing' AND p_new_status = 'resolved')
    )) OR
    (current_ticket.created_by = p_actor_id AND p_expected_status = 'resolved' AND p_new_status = 'closed')
  ) IS NOT TRUE THEN
    RAISE EXCEPTION 'Unauthorized ticket status transition';
  END IF;

  UPDATE public.tickets SET
    status = p_new_status,
    updated_at = changed_at,
    resolved_at = CASE WHEN p_new_status = 'resolved' THEN changed_at ELSE resolved_at END,
    closed_at = CASE WHEN p_new_status = 'closed' THEN changed_at ELSE closed_at END,
    resolution_notes = CASE WHEN p_new_status = 'resolved' AND NULLIF(trim(p_resolution_notes), '') IS NOT NULL
      THEN trim(p_resolution_notes) ELSE resolution_notes END
  WHERE id = p_ticket_id
  RETURNING * INTO result_ticket;

  INSERT INTO public.logs (action, entity_type, entity_id, user_id, user_email, user_role,
    changes, description, category, metadata, created_at)
  VALUES ('ticket_status_transition', 'ticket', p_ticket_id, actor.id, actor.email, actor.role,
    jsonb_build_object('status', jsonb_build_object('old', p_expected_status, 'new', p_new_status)),
    'Ticket status changed', 'tickets',
    jsonb_build_object('actor_name', COALESCE(NULLIF(actor.full_name, ''), actor.email)),
    changed_at);

  RETURN NEXT result_ticket;
END;
$$;

REVOKE ALL ON FUNCTION public.transition_ticket_with_history(uuid, text, text, uuid, text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.transition_ticket_with_history(uuid, text, text, uuid, text) TO service_role;

COMMIT;
