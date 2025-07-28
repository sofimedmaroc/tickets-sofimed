-- Simplified chat enhancements for the ticket system foundation

-- Add chat-specific fields to tickets table
ALTER TABLE tickets ADD COLUMN IF NOT EXISTS last_message_at TIMESTAMP WITH TIME ZONE;
ALTER TABLE tickets ADD COLUMN IF NOT EXISTS last_message_by UUID REFERENCES profiles(id);
ALTER TABLE tickets ADD COLUMN IF NOT EXISTS unread_count INTEGER DEFAULT 0;

-- Message read status table (to track which messages have been read by whom)
CREATE TABLE message_read_status (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  comment_id UUID REFERENCES ticket_comments(id) ON DELETE CASCADE NOT NULL,
  user_id UUID REFERENCES profiles(id) NOT NULL,
  read_at TIMESTAMP WITH TIME ZONE DEFAULT TIMEZONE('utc'::text, NOW()) NOT NULL,
  
  -- Ensure one read status per user per comment
  UNIQUE(comment_id, user_id)
);

-- Indexes for performance
CREATE INDEX idx_message_read_status_comment_id ON message_read_status(comment_id);
CREATE INDEX idx_message_read_status_user_id ON message_read_status(user_id);
CREATE INDEX idx_tickets_last_message_at ON tickets(last_message_at);

-- Function to update ticket's last message info when a comment is added
CREATE OR REPLACE FUNCTION update_ticket_last_message()
RETURNS TRIGGER AS $$
BEGIN
  -- Update the ticket's last message information
  UPDATE tickets 
  SET 
    last_message_at = NEW.created_at,
    last_message_by = NEW.user_id,
    updated_at = TIMEZONE('utc'::text, NOW())
  WHERE id = NEW.ticket_id;
  
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- Trigger to update last message info
CREATE TRIGGER trigger_update_ticket_last_message
  AFTER INSERT ON ticket_comments
  FOR EACH ROW EXECUTE PROCEDURE update_ticket_last_message();

-- Function to mark messages as read
CREATE OR REPLACE FUNCTION mark_message_as_read(p_comment_id UUID, p_user_id UUID)
RETURNS VOID AS $$
BEGIN
  INSERT INTO message_read_status (comment_id, user_id)
  VALUES (p_comment_id, p_user_id)
  ON CONFLICT (comment_id, user_id) DO NOTHING;
END;
$$ LANGUAGE plpgsql;

-- Function to mark all messages in a ticket as read
CREATE OR REPLACE FUNCTION mark_ticket_as_read(p_ticket_id UUID, p_user_id UUID)
RETURNS VOID AS $$
BEGIN
  -- Mark all comments in the ticket as read
  INSERT INTO message_read_status (comment_id, user_id)
  SELECT tc.id, p_user_id
  FROM ticket_comments tc
  WHERE tc.ticket_id = p_ticket_id
    AND NOT EXISTS (
      SELECT 1 FROM message_read_status mrs
      WHERE mrs.comment_id = tc.id AND mrs.user_id = p_user_id
    );
  
  -- Reset unread count for this user (if they're the ticket owner)
  UPDATE tickets 
  SET unread_count = 0
  WHERE id = p_ticket_id AND created_by = p_user_id;
END;
$$ LANGUAGE plpgsql;

-- View for ticket list with chat-style information
CREATE OR REPLACE VIEW ticket_chat_list AS
SELECT 
  t.id,
  t.ticket_number,
  t.title,
  t.status,
  t.priority,
  t.department,
  t.subsidiary,
  t.created_by,
  t.assigned_to,
  t.last_message_at,
  t.last_message_by,
  t.unread_count,
  t.created_at,
  t.updated_at,
  
  -- Creator profile
  creator.full_name as creator_name,
  creator.email as creator_email,
  creator.avatar_url as creator_avatar,
  
  -- Last message sender profile
  last_sender.full_name as last_sender_name,
  last_sender.email as last_sender_email,
  last_sender.avatar_url as last_sender_avatar,
  
  -- Last comment preview
  (
    SELECT content 
    FROM ticket_comments tc 
    WHERE tc.ticket_id = t.id 
    ORDER BY tc.created_at DESC 
    LIMIT 1
  ) as last_message_preview

FROM tickets t
LEFT JOIN profiles creator ON t.created_by = creator.id
LEFT JOIN profiles last_sender ON t.last_message_by = last_sender.id
ORDER BY t.last_message_at DESC NULLS LAST, t.created_at DESC;

-- View for ticket conversation with all messages
CREATE OR REPLACE VIEW ticket_conversation AS
SELECT 
  tc.id as message_id,
  tc.ticket_id,
  tc.content,
  tc.attachments,
  tc.is_internal,
  tc.created_at as message_created_at,
  tc.updated_at as message_updated_at,
  
  -- Sender information
  tc.user_id as sender_id,
  sender.full_name as sender_name,
  sender.email as sender_email,
  sender.avatar_url as sender_avatar,
  sender.role as sender_role,
  
  -- Ticket information
  t.ticket_number,
  t.title as ticket_title,
  t.status as ticket_status,
  t.priority as ticket_priority,
  t.department,
  t.subsidiary

FROM ticket_comments tc
JOIN tickets t ON tc.ticket_id = t.id
JOIN profiles sender ON tc.user_id = sender.id
ORDER BY tc.created_at ASC; 