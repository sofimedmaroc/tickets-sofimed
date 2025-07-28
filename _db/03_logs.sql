-- Logs table to track all system activities and changes
CREATE TABLE logs (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  
  -- Log details
  action TEXT NOT NULL, -- e.g., 'ticket_created', 'ticket_updated', 'user_login', 'status_changed'
  entity_type TEXT NOT NULL, -- e.g., 'ticket', 'user', 'profile', 'comment'
  entity_id UUID, -- ID of the entity being logged
  
  -- User and context
  user_id UUID REFERENCES profiles(id),
  user_email TEXT,
  user_role TEXT,
  
  -- Change details
  old_values JSONB, -- Previous state for updates
  new_values JSONB, -- New state for updates
  changes JSONB, -- Specific fields that changed
  
  -- Additional context
  description TEXT, -- Human-readable description of the action
  metadata JSONB DEFAULT '{}'::jsonb, -- Additional context data
  
  -- Categorization
  log_level TEXT NOT NULL DEFAULT 'info' CHECK (log_level IN ('debug', 'info', 'warning', 'error', 'critical')),
  category TEXT NOT NULL, -- e.g., 'auth', 'tickets', 'admin', 'system'
  
  -- Timestamps
  created_at TIMESTAMP WITH TIME ZONE DEFAULT TIMEZONE('utc'::text, NOW()) NOT NULL
);

-- Indexes for performance
CREATE INDEX idx_logs_user_id ON logs(user_id);
CREATE INDEX idx_logs_entity_type ON logs(entity_type);
CREATE INDEX idx_logs_entity_id ON logs(entity_id);
CREATE INDEX idx_logs_action ON logs(action);
CREATE INDEX idx_logs_category ON logs(category);
CREATE INDEX idx_logs_created_at ON logs(created_at);
CREATE INDEX idx_logs_log_level ON logs(log_level);

-- Simplified function to create audit logs for ticket changes
CREATE OR REPLACE FUNCTION log_ticket_changes()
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
  ELSIF TG_OP = 'DELETE' THEN
    action_type := 'ticket_deleted';
  END IF;

  -- For updates, track what changed
  IF TG_OP = 'UPDATE' THEN
    FOR field_name IN SELECT unnest(ARRAY['title', 'description', 'priority', 'status', 'category', 'assigned_to', 'resolution']) LOOP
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

  -- Insert log entry
  INSERT INTO logs (
    action,
    entity_type,
    entity_id,
    old_values,
    new_values,
    changes,
    description,
    category
  ) VALUES (
    action_type,
    'ticket',
    COALESCE(NEW.id, OLD.id),
    CASE WHEN TG_OP = 'UPDATE' THEN to_jsonb(OLD) ELSE NULL END,
    CASE WHEN TG_OP != 'DELETE' THEN to_jsonb(NEW) ELSE NULL END,
    CASE WHEN TG_OP = 'UPDATE' THEN changes_json ELSE NULL END,
    CASE 
      WHEN TG_OP = 'INSERT' THEN 'Ticket created: ' || NEW.title
      WHEN TG_OP = 'UPDATE' THEN 'Ticket updated: ' || NEW.title
      WHEN TG_OP = 'DELETE' THEN 'Ticket deleted: ' || OLD.title
    END,
    'tickets'
  );

  RETURN COALESCE(NEW, OLD);
END;
$$ LANGUAGE plpgsql;

-- Trigger for ticket audit logging
CREATE TRIGGER trigger_log_ticket_changes
  AFTER INSERT OR UPDATE OR DELETE ON tickets
  FOR EACH ROW EXECUTE PROCEDURE log_ticket_changes(); 