-- Atomically records the requester's validation and closes the ticket.
BEGIN;

CREATE OR REPLACE FUNCTION public.confirm_ticket_resolution_with_history(
  p_ticket_id uuid,
  p_actor_id uuid
)
RETURNS TABLE (
  ticket_id uuid,
  ticket_status text,
  confirmed_at timestamptz,
  already_confirmed boolean
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  actor public.profiles%ROWTYPE;
  current_ticket public.tickets%ROWTYPE;
  existing_confirmation timestamptz;
  confirmation_time timestamptz;
  status_changed_at timestamptz;
  owner_name text;
  ticket_number text;
  was_already_confirmed boolean;
BEGIN
  SELECT * INTO actor
  FROM public.profiles
  WHERE id = p_actor_id;
  IF NOT FOUND THEN RAISE EXCEPTION 'Ticket owner not found'; END IF;

  SELECT * INTO current_ticket
  FROM public.tickets
  WHERE id = p_ticket_id
  FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'Ticket not found'; END IF;
  IF current_ticket.created_by IS DISTINCT FROM p_actor_id THEN
    RAISE EXCEPTION 'Only the ticket creator can confirm its resolution';
  END IF;
  IF current_ticket.status NOT IN ('resolved', 'closed') THEN
    RAISE EXCEPTION 'Ticket is not awaiting resolution confirmation';
  END IF;

  SELECT log.created_at INTO existing_confirmation
  FROM public.logs AS log
  WHERE log.action = 'ticket_resolution_confirmed'
    AND log.entity_type = 'ticket'
    AND log.entity_id = p_ticket_id
  LIMIT 1;
  was_already_confirmed := existing_confirmation IS NOT NULL;

  IF was_already_confirmed THEN
    confirmation_time := existing_confirmation;
  ELSE
    confirmation_time := clock_timestamp();
    owner_name := COALESCE(NULLIF(actor.full_name, ''), actor.email, 'Utilisateur');
    ticket_number := regexp_replace(
      COALESCE(
        NULLIF(current_ticket.ticket_number, ''),
        'TKT-' || upper(substr(current_ticket.id::text, 1, 8))
      ),
      '^#',
      ''
    );

    INSERT INTO public.logs (
      action, entity_type, entity_id, user_id, user_email, user_role,
      description, category, metadata, created_at
    )
    VALUES (
      'ticket_resolution_confirmed',
      'ticket',
      p_ticket_id,
      actor.id,
      actor.email,
      actor.role,
      format('Résolution confirmée par %s pour le ticket %s', owner_name, ticket_number),
      'tickets',
      jsonb_build_object(
        'ticket_id', p_ticket_id,
        'ticket_number', ticket_number,
        'title', current_ticket.title
      ),
      confirmation_time
    );
  END IF;

  IF current_ticket.status = 'resolved' THEN
    status_changed_at := clock_timestamp();
    UPDATE public.tickets
    SET status = 'closed',
        updated_at = status_changed_at,
        closed_at = status_changed_at
    WHERE id = p_ticket_id;

    INSERT INTO public.logs (
      action, entity_type, entity_id, user_id, user_email, user_role,
      changes, description, category, metadata, created_at
    )
    VALUES (
      'ticket_status_transition',
      'ticket',
      p_ticket_id,
      actor.id,
      actor.email,
      actor.role,
      jsonb_build_object('status', jsonb_build_object('old', 'resolved', 'new', 'closed')),
      'Ticket status changed',
      'tickets',
      jsonb_build_object('actor_name', COALESCE(NULLIF(actor.full_name, ''), actor.email)),
      status_changed_at
    );
  END IF;

  RETURN QUERY
  SELECT current_ticket.id, 'closed'::text, confirmation_time, was_already_confirmed;
END;
$$;

REVOKE ALL ON FUNCTION public.confirm_ticket_resolution_with_history(uuid, uuid)
  FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.confirm_ticket_resolution_with_history(uuid, uuid)
  TO service_role;

NOTIFY pgrst, 'reload schema';
COMMIT;
