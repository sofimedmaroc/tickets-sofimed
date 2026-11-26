CREATE UNIQUE INDEX IF NOT EXISTS idx_logs_ticket_resolution_confirmed
  ON public.logs (entity_id)
  WHERE entity_type = 'ticket'
    AND action = 'ticket_resolution_confirmed'
    AND entity_id IS NOT NULL;

CREATE OR REPLACE FUNCTION public.add_ticket_message(
  p_ticket_id UUID,
  p_sender_id UUID,
  p_content TEXT,
  p_content_html TEXT DEFAULT NULL,
  p_attachments JSONB DEFAULT '[]'::jsonb,
  p_message_type TEXT DEFAULT 'message',
  p_is_internal BOOLEAN DEFAULT false,
  p_reply_to_message_id UUID DEFAULT NULL
)
RETURNS UUID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  message_id UUID;
  ticket_status TEXT;
  ticket_creator UUID;
BEGIN
  IF auth.uid() IS NULL OR auth.uid() <> p_sender_id THEN
    RAISE EXCEPTION 'ticket_message_forbidden' USING ERRCODE = '42501';
  END IF;

  SELECT status, created_by
    INTO ticket_status, ticket_creator
    FROM public.tickets
   WHERE id = p_ticket_id
   FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'ticket_not_found' USING ERRCODE = 'P0002';
  END IF;

  IF ticket_status = 'closed' THEN
    RAISE EXCEPTION 'ticket_closed' USING ERRCODE = '55000';
  END IF;

  IF COALESCE(public.can_user_access_ticket_simple(p_ticket_id, p_sender_id), false) IS NOT TRUE THEN
    RAISE EXCEPTION 'ticket_message_forbidden' USING ERRCODE = '42501';
  END IF;

  IF ticket_creator = p_sender_id AND EXISTS (
    SELECT 1
      FROM public.logs
     WHERE entity_id = p_ticket_id
       AND entity_type = 'ticket'
       AND action = 'ticket_resolution_confirmed'
  ) THEN
    RAISE EXCEPTION 'ticket_resolution_confirmed' USING ERRCODE = '55000';
  END IF;

  INSERT INTO public.ticket_messages (
    ticket_id,
    sender_id,
    content,
    content_html,
    attachments,
    message_type,
    is_internal,
    reply_to_message_id
  ) VALUES (
    p_ticket_id,
    p_sender_id,
    p_content,
    p_content_html,
    p_attachments,
    p_message_type,
    p_is_internal,
    p_reply_to_message_id
  )
  RETURNING id INTO message_id;

  RETURN message_id;
END;
$$;

REVOKE EXECUTE ON FUNCTION public.add_ticket_message(UUID, UUID, TEXT, TEXT, JSONB, TEXT, BOOLEAN, UUID)
  FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.add_ticket_message(UUID, UUID, TEXT, TEXT, JSONB, TEXT, BOOLEAN, UUID)
  TO authenticated;
