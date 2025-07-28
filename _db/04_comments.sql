-- Comments table for ticket conversations
CREATE TABLE ticket_comments (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  ticket_id UUID REFERENCES tickets(id) ON DELETE CASCADE NOT NULL,
  user_id UUID REFERENCES profiles(id) NOT NULL,
  
  -- Comment content
  content TEXT NOT NULL,
  is_internal BOOLEAN DEFAULT false, -- Internal comments only visible to agents/admins
  
  -- Attachments
  attachments JSONB DEFAULT '[]'::jsonb,
  
  -- Timestamps
  created_at TIMESTAMP WITH TIME ZONE DEFAULT TIMEZONE('utc'::text, NOW()) NOT NULL,
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT TIMEZONE('utc'::text, NOW()) NOT NULL
);

-- Indexes
CREATE INDEX idx_ticket_comments_ticket_id ON ticket_comments(ticket_id);
CREATE INDEX idx_ticket_comments_user_id ON ticket_comments(user_id);
CREATE INDEX idx_ticket_comments_created_at ON ticket_comments(created_at);

-- Update timestamp trigger
CREATE TRIGGER update_ticket_comments_updated_at
  BEFORE UPDATE ON ticket_comments
  FOR EACH ROW EXECUTE PROCEDURE update_updated_at_column();

-- Simplified function to log comment activities
CREATE OR REPLACE FUNCTION log_comment_changes()
RETURNS TRIGGER AS $$
DECLARE
  action_type TEXT;
  ticket_info RECORD;
BEGIN
  -- Determine action type
  IF TG_OP = 'INSERT' THEN
    action_type := 'comment_created';
  ELSIF TG_OP = 'UPDATE' THEN
    action_type := 'comment_updated';
  ELSIF TG_OP = 'DELETE' THEN
    action_type := 'comment_deleted';
  END IF;

  -- Get ticket information
  SELECT ticket_number, title INTO ticket_info
  FROM tickets 
  WHERE id = COALESCE(NEW.ticket_id, OLD.ticket_id);

  -- Insert log entry
  INSERT INTO logs (
    action,
    entity_type,
    entity_id,
    user_id,
    old_values,
    new_values,
    description,
    category,
    metadata
  ) VALUES (
    action_type,
    'comment',
    COALESCE(NEW.id, OLD.id),
    COALESCE(NEW.user_id, OLD.user_id),
    CASE WHEN TG_OP = 'UPDATE' THEN to_jsonb(OLD) ELSE NULL END,
    CASE WHEN TG_OP != 'DELETE' THEN to_jsonb(NEW) ELSE NULL END,
    CASE 
      WHEN TG_OP = 'INSERT' THEN 'Comment added to ticket ' || ticket_info.ticket_number
      WHEN TG_OP = 'UPDATE' THEN 'Comment updated on ticket ' || ticket_info.ticket_number
      WHEN TG_OP = 'DELETE' THEN 'Comment deleted from ticket ' || ticket_info.ticket_number
    END,
    'tickets',
    jsonb_build_object(
      'ticket_id', COALESCE(NEW.ticket_id, OLD.ticket_id),
      'ticket_number', ticket_info.ticket_number,
      'ticket_title', ticket_info.title,
      'is_internal', COALESCE(NEW.is_internal, OLD.is_internal)
    )
  );

  RETURN COALESCE(NEW, OLD);
END;
$$ LANGUAGE plpgsql;

-- Trigger for comment audit logging
CREATE TRIGGER trigger_log_comment_changes
  AFTER INSERT OR UPDATE OR DELETE ON ticket_comments
  FOR EACH ROW EXECUTE PROCEDURE log_comment_changes(); 