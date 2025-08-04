-- ===================================================================
-- ENHANCED TIMELINE QUERIES FOR TICKET EVENTS
-- ===================================================================
-- This file adds optimizations and views for efficient timeline rendering
-- using the existing logs table structure.

-- ===================================================================
-- 1. ADDITIONAL INDEXES FOR TIMELINE PERFORMANCE
-- ===================================================================

-- Composite index for ticket timeline queries (if not exists)
CREATE INDEX IF NOT EXISTS idx_logs_ticket_timeline 
ON logs(entity_type, entity_id, created_at DESC) 
WHERE entity_type IN ('ticket', 'comment', 'message');

-- Index for timeline event types
CREATE INDEX IF NOT EXISTS idx_logs_timeline_actions 
ON logs(action, created_at DESC) 
WHERE action IN (
  'ticket_created', 'ticket_updated', 'status_changed', 
  'message_sent', 'comment_created', 'attachment_added',
  'ticket_resolved', 'ticket_reopened', 'ticket_cancelled'
);

-- ===================================================================
-- 2. TIMELINE VIEW FOR EFFICIENT QUERIES
-- ===================================================================

CREATE OR REPLACE VIEW ticket_timeline_events AS
SELECT 
  l.id,
  l.entity_id as ticket_id,
  l.action as event_type,
  l.created_at as event_timestamp,
  l.description,
  l.metadata,
  l.user_id,
  l.user_email,
  p.full_name as user_name,
  p.avatar_url as user_avatar,
  
  -- Event categorization for timeline rendering
  CASE 
    WHEN l.action = 'ticket_created' THEN 'creation'
    WHEN l.action IN ('ticket_updated', 'status_changed') THEN 'status_change'
    WHEN l.action IN ('message_sent', 'comment_created') THEN 'message'
    WHEN l.action = 'attachment_added' THEN 'attachment'
    WHEN l.action IN ('ticket_resolved', 'ticket_closed') THEN 'resolution'
    WHEN l.action IN ('ticket_reopened', 'ticket_cancelled') THEN 'reopening'
    ELSE 'other'
  END as timeline_category,
  
  -- Extract specific data for timeline display
  CASE 
    WHEN l.action = 'status_changed' THEN 
      COALESCE(l.new_values->>'status', l.changes->'status'->>'new')
    WHEN l.action IN ('message_sent', 'comment_created') THEN 
      COALESCE(l.new_values->>'content', l.metadata->>'content')
    ELSE l.action
  END as event_data

FROM logs l
LEFT JOIN profiles p ON l.user_id = p.id
WHERE l.entity_type = 'ticket'
   OR (l.entity_type IN ('comment', 'message') AND l.metadata->>'ticket_id' IS NOT NULL);

-- ===================================================================
-- 3. FUNCTIONS FOR TIMELINE DATA RETRIEVAL
-- ===================================================================

-- Function to get complete timeline for a ticket
CREATE OR REPLACE FUNCTION get_ticket_timeline(ticket_uuid UUID)
RETURNS TABLE (
  event_id UUID,
  event_type TEXT,
  event_timestamp TIMESTAMPTZ,
  event_category TEXT,
  event_description TEXT,
  event_data TEXT,
  user_name TEXT,
  user_email TEXT,
  user_avatar TEXT,
  metadata JSONB
) AS $$
BEGIN
  RETURN QUERY
  SELECT 
    te.id as event_id,
    te.event_type,
    te.event_timestamp,
    te.timeline_category as event_category,
    te.description as event_description,
    te.event_data,
    te.user_name,
    te.user_email,
    te.user_avatar,
    te.metadata
  FROM ticket_timeline_events te
  WHERE te.ticket_id = ticket_uuid
     OR te.metadata->>'ticket_id' = ticket_uuid::text
  ORDER BY te.event_timestamp ASC;
END;
$$ LANGUAGE plpgsql;

-- ===================================================================
-- 4. ENHANCED LOGGING FOR MISSING EVENTS
-- ===================================================================

-- Function to log status changes explicitly
CREATE OR REPLACE FUNCTION log_status_change(
  p_ticket_id UUID,
  p_old_status TEXT,
  p_new_status TEXT,
  p_user_id UUID,
  p_reason TEXT DEFAULT NULL
)
RETURNS VOID AS $$
DECLARE
  ticket_info RECORD;
BEGIN
  -- Get ticket information
  SELECT ticket_number, title INTO ticket_info
  FROM tickets WHERE id = p_ticket_id;
  
  -- Insert specific status change log
  INSERT INTO logs (
    action,
    entity_type,
    entity_id,
    user_id,
    old_values,
    new_values,
    changes,
    description,
    category,
    metadata
  ) VALUES (
    'status_changed',
    'ticket',
    p_ticket_id,
    p_user_id,
    jsonb_build_object('status', p_old_status),
    jsonb_build_object('status', p_new_status),
    jsonb_build_object('status', jsonb_build_object('old', p_old_status, 'new', p_new_status)),
    COALESCE(p_reason, 'Status changed from ' || p_old_status || ' to ' || p_new_status),
    'tickets',
    jsonb_build_object(
      'ticket_number', ticket_info.ticket_number,
      'ticket_title', ticket_info.title,
      'status_change_reason', p_reason
    )
  );
END;
$$ LANGUAGE plpgsql;

-- Function to log message events
CREATE OR REPLACE FUNCTION log_message_event(
  p_ticket_id UUID,
  p_message_id UUID,
  p_user_id UUID,
  p_content TEXT,
  p_has_attachments BOOLEAN DEFAULT FALSE
)
RETURNS VOID AS $$
DECLARE
  ticket_info RECORD;
BEGIN
  -- Get ticket information
  SELECT ticket_number, title INTO ticket_info
  FROM tickets WHERE id = p_ticket_id;
  
  -- Insert message log
  INSERT INTO logs (
    action,
    entity_type,
    entity_id,
    user_id,
    new_values,
    description,
    category,
    metadata
  ) VALUES (
    'message_sent',
    'message',
    p_message_id,
    p_user_id,
    jsonb_build_object('content', p_content, 'has_attachments', p_has_attachments),
    'Message sent on ticket ' || ticket_info.ticket_number,
    'tickets',
    jsonb_build_object(
      'ticket_id', p_ticket_id,
      'ticket_number', ticket_info.ticket_number,
      'ticket_title', ticket_info.title,
      'content_preview', LEFT(p_content, 100),
      'has_attachments', p_has_attachments
    )
  );
END;
$$ LANGUAGE plpgsql;

-- ===================================================================
-- 5. UPDATE EXISTING TRIGGERS TO USE NEW LOGGING
-- ===================================================================

-- Enhanced ticket update trigger to specifically track status changes
CREATE OR REPLACE FUNCTION enhanced_log_ticket_changes()
RETURNS TRIGGER AS $$
DECLARE
  action_type TEXT;
  changes_json JSONB := '{}'::jsonb;
  field_name TEXT;
BEGIN
  -- Determine action type
  IF TG_OP = 'INSERT' THEN
    action_type := 'ticket_created';
  ELSIF TG_OP = 'UPDATE' THEN
    action_type := 'ticket_updated';
    
    -- Special handling for status changes
    IF OLD.status IS DISTINCT FROM NEW.status THEN
      PERFORM log_status_change(
        NEW.id,
        OLD.status,
        NEW.status,
        NEW.updated_by,
        'Status updated via ticket edit'
      );
    END IF;
  ELSIF TG_OP = 'DELETE' THEN
    action_type := 'ticket_deleted';
  END IF;

  -- Continue with original logging logic
  IF TG_OP = 'UPDATE' THEN
    FOR field_name IN SELECT unnest(ARRAY['title', 'description', 'priority', 'category', 'assigned_to', 'resolution']) LOOP
      IF (to_jsonb(OLD) ->> field_name) IS DISTINCT FROM (to_jsonb(NEW) ->> field_name) THEN
        changes_json := changes_json || jsonb_build_object(
          field_name, jsonb_build_object(
            'old', to_jsonb(OLD) ->> field_name,
            'new', to_jsonb(NEW) ->> field_name
          )
        );
      END IF;
    END LOOP;
  END IF;

  -- Insert general log entry (excluding status changes as they're logged separately)
  IF NOT (TG_OP = 'UPDATE' AND OLD.status IS DISTINCT FROM NEW.status AND jsonb_object_keys(changes_json) = '{}') THEN
    INSERT INTO logs (
      action,
      entity_type,
      entity_id,
      user_id,
      old_values,
      new_values,
      changes,
      description,
      category,
      metadata
    ) VALUES (
      action_type,
      'ticket',
      COALESCE(NEW.id, OLD.id),
      COALESCE(NEW.updated_by, NEW.created_by, OLD.updated_by, OLD.created_by),
      CASE WHEN TG_OP = 'UPDATE' THEN to_jsonb(OLD) ELSE NULL END,
      CASE WHEN TG_OP != 'DELETE' THEN to_jsonb(NEW) ELSE NULL END,
      CASE WHEN TG_OP = 'UPDATE' THEN changes_json ELSE NULL END,
      CASE 
        WHEN TG_OP = 'INSERT' THEN 'Ticket created: ' || NEW.title
        WHEN TG_OP = 'UPDATE' THEN 'Ticket updated: ' || NEW.title
        WHEN TG_OP = 'DELETE' THEN 'Ticket deleted: ' || OLD.title
      END,
      'tickets',
      jsonb_build_object(
        'ticket_number', COALESCE(NEW.ticket_number, OLD.ticket_number),
        'title', COALESCE(NEW.title, OLD.title),
        'priority', COALESCE(NEW.priority, OLD.priority),
        'status', COALESCE(NEW.status, OLD.status)
      )
    );
  END IF;

  RETURN COALESCE(NEW, OLD);
END;
$$ LANGUAGE plpgsql;

-- Replace the existing trigger
DROP TRIGGER IF EXISTS trigger_log_ticket_changes ON tickets;
CREATE TRIGGER trigger_log_ticket_changes
  AFTER INSERT OR UPDATE OR DELETE ON tickets
  FOR EACH ROW EXECUTE PROCEDURE enhanced_log_ticket_changes();

-- ===================================================================
-- 6. SAMPLE QUERY EXAMPLES
-- ===================================================================

/*
-- Get timeline for a specific ticket:
SELECT * FROM get_ticket_timeline('your-ticket-uuid-here');

-- Get all status changes for a ticket:
SELECT * FROM ticket_timeline_events 
WHERE ticket_id = 'your-ticket-uuid-here' 
  AND timeline_category = 'status_change'
ORDER BY event_timestamp;

-- Get recent activity across all tickets:
SELECT * FROM ticket_timeline_events 
WHERE event_timestamp >= NOW() - INTERVAL '7 days'
ORDER BY event_timestamp DESC
LIMIT 50;
*/