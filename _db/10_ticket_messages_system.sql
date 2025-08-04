-- ===================================================================
-- TICKET MESSAGES SYSTEM - SIMPLIFIED CHAT-STYLE MESSAGES
-- ===================================================================
-- This replaces the complex ticket_comments, ticket_mentions system
-- with a simple, clean messages table for chat-style communication.

-- Drop existing tables if they exist (clean slate)
DROP TABLE IF EXISTS message_read_status CASCADE;
DROP TABLE IF EXISTS ticket_mentions CASCADE;
DROP TABLE IF EXISTS ticket_participants CASCADE;
DROP TABLE IF EXISTS ticket_comments CASCADE;

-- ===================================================================
-- 1. TICKET MESSAGES TABLE
-- ===================================================================

CREATE TABLE ticket_messages (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  ticket_id UUID REFERENCES tickets(id) ON DELETE CASCADE NOT NULL,
  sender_id UUID REFERENCES profiles(id) NOT NULL,
  
  -- Message content
  content TEXT NOT NULL, -- Plain text content
  content_html TEXT, -- Rich HTML content from WYSIWYG editor
  
  -- Message metadata
  message_type TEXT NOT NULL DEFAULT 'message' CHECK (message_type IN ('message', 'system', 'status_change', 'assignment')),
  is_internal BOOLEAN DEFAULT false, -- Internal messages only visible to agents/admins
  
  -- Attachments (JSONB array)
  attachments JSONB DEFAULT '[]'::jsonb,
  
  -- Message threading (for replies)
  reply_to_message_id UUID REFERENCES ticket_messages(id),
  
  -- Additional metadata
  metadata JSONB DEFAULT '{}'::jsonb, -- For storing extra data like status changes, etc.
  
  -- Timestamps
  created_at TIMESTAMP WITH TIME ZONE DEFAULT TIMEZONE('utc'::text, NOW()) NOT NULL,
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT TIMEZONE('utc'::text, NOW()) NOT NULL,
  
  -- Soft delete
  deleted_at TIMESTAMP WITH TIME ZONE
);

-- Indexes for performance
CREATE INDEX idx_ticket_messages_ticket_id ON ticket_messages(ticket_id);
CREATE INDEX idx_ticket_messages_sender_id ON ticket_messages(sender_id);
CREATE INDEX idx_ticket_messages_created_at ON ticket_messages(created_at);
CREATE INDEX idx_ticket_messages_message_type ON ticket_messages(message_type);
CREATE INDEX idx_ticket_messages_reply_to ON ticket_messages(reply_to_message_id);
CREATE INDEX idx_ticket_messages_deleted_at ON ticket_messages(deleted_at);

-- ===================================================================
-- 2. UPDATE TICKETS TABLE FOR CHAT FEATURES
-- ===================================================================

-- Add chat-specific columns to tickets if they don't exist
ALTER TABLE tickets ADD COLUMN IF NOT EXISTS last_message_at TIMESTAMP WITH TIME ZONE;
ALTER TABLE tickets ADD COLUMN IF NOT EXISTS last_message_by UUID REFERENCES profiles(id);
ALTER TABLE tickets ADD COLUMN IF NOT EXISTS message_count INTEGER DEFAULT 0;
CREATE INDEX IF NOT EXISTS idx_tickets_last_message_at ON tickets(last_message_at);

-- ===================================================================
-- 3. FUNCTIONS AND TRIGGERS
-- ===================================================================

-- Update timestamp trigger for messages
CREATE TRIGGER update_ticket_messages_updated_at
  BEFORE UPDATE ON ticket_messages
  FOR EACH ROW EXECUTE PROCEDURE update_updated_at_column();

-- Function to update ticket's last message info when a message is added
CREATE OR REPLACE FUNCTION update_ticket_last_message_info()
RETURNS TRIGGER AS $$
BEGIN
  -- Only update for non-deleted messages
  IF NEW.deleted_at IS NULL THEN
    UPDATE tickets 
    SET 
      last_message_at = NEW.created_at,
      last_message_by = NEW.sender_id,
      message_count = (
        SELECT COUNT(*) 
        FROM ticket_messages 
        WHERE ticket_id = NEW.ticket_id 
        AND deleted_at IS NULL
      ),
      updated_at = TIMEZONE('utc'::text, NOW())
    WHERE id = NEW.ticket_id;
  END IF;
  
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- Trigger to update last message info
DROP TRIGGER IF EXISTS trigger_update_ticket_last_message ON ticket_messages;
CREATE TRIGGER trigger_update_ticket_last_message
  AFTER INSERT ON ticket_messages
  FOR EACH ROW EXECUTE PROCEDURE update_ticket_last_message_info();

-- Function to get ticket with messages
CREATE OR REPLACE FUNCTION get_ticket_with_messages(p_ticket_id UUID, p_user_id UUID)
RETURNS TABLE (
  -- Ticket info
  ticket_id UUID,
  ticket_number TEXT,
  title TEXT,
  description TEXT,
  status TEXT,
  priority TEXT,
  department TEXT,
  subsidiary TEXT,
  category TEXT,
  created_by UUID,
  assigned_to UUID,
  created_at TIMESTAMP WITH TIME ZONE,
  updated_at TIMESTAMP WITH TIME ZONE,
  participants JSONB,
  
  -- Creator info
  creator_name TEXT,
  creator_email TEXT,
  creator_avatar TEXT,
  
  -- Assignee info
  assignee_name TEXT,
  assignee_email TEXT,
  assignee_avatar TEXT,
  
  -- Messages
  message_id UUID,
  message_content TEXT,
  message_content_html TEXT,
  message_type TEXT,
  message_created_at TIMESTAMP WITH TIME ZONE,
  message_attachments JSONB,
  message_reply_to UUID,
  
  -- Message sender info
  sender_id UUID,
  sender_name TEXT,
  sender_email TEXT,
  sender_avatar TEXT,
  sender_role TEXT
) AS $$
BEGIN
  RETURN QUERY
  SELECT 
    -- Ticket info
    t.id,
    t.ticket_number,
    t.title,
    t.description,
    t.status,
    t.priority,
    t.department,
    t.subsidiary,
    t.category,
    t.created_by,
    t.assigned_to,
    t.created_at,
    t.updated_at,
    COALESCE(t.participants, '[]'::jsonb),
    
    -- Creator info
    creator.full_name,
    creator.email,
    creator.avatar_url,
    
    -- Assignee info
    assignee.full_name,
    assignee.email,
    assignee.avatar_url,
    
    -- Messages
    tm.id,
    tm.content,
    tm.content_html,
    tm.message_type,
    tm.created_at,
    tm.attachments,
    tm.reply_to_message_id,
    
    -- Message sender info
    tm.sender_id,
    sender.full_name,
    sender.email,
    sender.avatar_url,
    sender.role
    
  FROM tickets t
  LEFT JOIN profiles creator ON t.created_by = creator.id
  LEFT JOIN profiles assignee ON t.assigned_to = assignee.id
  LEFT JOIN ticket_messages tm ON t.id = tm.ticket_id AND tm.deleted_at IS NULL
  LEFT JOIN profiles sender ON tm.sender_id = sender.id
  WHERE t.id = p_ticket_id
  ORDER BY tm.created_at ASC;
END;
$$ LANGUAGE plpgsql;

-- Function to add a message to a ticket
CREATE OR REPLACE FUNCTION add_ticket_message(
  p_ticket_id UUID,
  p_sender_id UUID,
  p_content TEXT,
  p_content_html TEXT DEFAULT NULL,
  p_attachments JSONB DEFAULT '[]'::jsonb,
  p_message_type TEXT DEFAULT 'message',
  p_is_internal BOOLEAN DEFAULT false,
  p_reply_to_message_id UUID DEFAULT NULL
)
RETURNS UUID AS $$
DECLARE
  message_id UUID;
BEGIN
  INSERT INTO ticket_messages (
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
$$ LANGUAGE plpgsql;

-- ===================================================================
-- 4. VIEWS FOR EASY QUERYING
-- ===================================================================

-- View for ticket messages with sender details
CREATE OR REPLACE VIEW ticket_messages_view AS
SELECT 
  tm.id,
  tm.ticket_id,
  tm.content,
  tm.content_html,
  tm.message_type,
  tm.is_internal,
  tm.attachments,
  tm.reply_to_message_id,
  tm.metadata,
  tm.created_at,
  tm.updated_at,
  
  -- Sender info
  sender.id as sender_id,
  sender.full_name as sender_name,
  sender.email as sender_email,
  sender.avatar_url as sender_avatar,
  sender.role as sender_role,
  sender.department as sender_department,
  
  -- Ticket info
  t.ticket_number,
  t.title as ticket_title,
  t.status as ticket_status,
  t.priority as ticket_priority
  
FROM ticket_messages tm
JOIN profiles sender ON tm.sender_id = sender.id
JOIN tickets t ON tm.ticket_id = t.id
WHERE tm.deleted_at IS NULL
ORDER BY tm.created_at ASC;

-- ===================================================================
-- DEPLOYMENT COMPLETE
-- ===================================================================

-- Example usage:
-- SELECT * FROM get_ticket_with_messages('ticket-uuid', 'user-uuid');
-- SELECT add_ticket_message('ticket-uuid', 'user-uuid', 'Hello world!', '<p>Hello world!</p>');
-- SELECT * FROM ticket_messages_view WHERE ticket_id = 'ticket-uuid';