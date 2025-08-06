-- ===================================================================
-- QUICK FIX FOR TRIGGER ERROR
-- ===================================================================
-- This fixes the specific "jsonb_object_keys" issue in the trigger

CREATE OR REPLACE FUNCTION enhanced_log_ticket_changes()
RETURNS TRIGGER AS $$
DECLARE
  action_type TEXT;
  changes_json JSONB := '{}'::jsonb;
  field_name TEXT;
  has_changes BOOLEAN := FALSE;
BEGIN
  -- Determine action type
  IF TG_OP = 'INSERT' THEN
    action_type := 'ticket_created';
  ELSIF TG_OP = 'UPDATE' THEN
    action_type := 'ticket_updated';
    
    -- Special handling for status changes - REMOVE THE PROBLEMATIC CALL
    -- Just let the normal logging handle status changes for now
  ELSIF TG_OP = 'DELETE' THEN
    action_type := 'ticket_deleted';
  END IF;

  -- Continue with original logging logic
  IF TG_OP = 'UPDATE' THEN
    FOR field_name IN SELECT unnest(ARRAY['title', 'description', 'priority', 'category', 'assigned_to', 'resolution', 'status']) LOOP
      IF (to_jsonb(OLD) ->> field_name) IS DISTINCT FROM (to_jsonb(NEW) ->> field_name) THEN
        changes_json := changes_json || jsonb_build_object(
          field_name, jsonb_build_object(
            'old', to_jsonb(OLD) ->> field_name,
            'new', to_jsonb(NEW) ->> field_name
          )
        );
        has_changes := TRUE;
      END IF;
    END LOOP;
  END IF;

  -- Insert general log entry - FIXED CONDITION
  IF TG_OP != 'UPDATE' OR has_changes THEN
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
        WHEN TG_OP = 'UPDATE' AND OLD.status IS DISTINCT FROM NEW.status THEN 
          'Status changed from ' || OLD.status || ' to ' || NEW.status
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
EXCEPTION
  WHEN OTHERS THEN
    -- If logging fails, don't fail the main operation
    RAISE WARNING 'Failed to log ticket change: %', SQLERRM;
    RETURN COALESCE(NEW, OLD);
END;
$$ LANGUAGE plpgsql;