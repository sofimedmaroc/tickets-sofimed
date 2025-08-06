-- ===================================================================
-- FIX TRIGGER ERROR - TEMPORARY SOLUTION
-- ===================================================================
-- This fixes the "argument of AND must not return a set" error
-- by temporarily disabling problematic triggers and creating a simpler version

-- ===================================================================
-- 1. DISABLE PROBLEMATIC TRIGGERS TEMPORARILY
-- ===================================================================

-- Drop the problematic trigger if it exists
DROP TRIGGER IF EXISTS trigger_log_ticket_changes ON tickets;
DROP TRIGGER IF EXISTS enhanced_log_ticket_changes ON tickets;

-- ===================================================================
-- 2. CREATE A SIMPLER TRIGGER FUNCTION
-- ===================================================================

CREATE OR REPLACE FUNCTION simple_log_ticket_changes()
RETURNS TRIGGER AS $$
DECLARE
  action_type TEXT;
  ticket_number_val TEXT;
  ticket_title_val TEXT;
BEGIN
  -- Determine action type
  IF TG_OP = 'INSERT' THEN
    action_type := 'ticket_created';
    ticket_number_val := NEW.ticket_number;
    ticket_title_val := NEW.title;
  ELSIF TG_OP = 'UPDATE' THEN
    action_type := 'ticket_updated';
    ticket_number_val := NEW.ticket_number;
    ticket_title_val := NEW.title;
    
    -- Special case for status changes
    IF OLD.status IS DISTINCT FROM NEW.status THEN
      action_type := 'status_changed';
    END IF;
  ELSIF TG_OP = 'DELETE' THEN
    action_type := 'ticket_deleted';
    ticket_number_val := OLD.ticket_number;
    ticket_title_val := OLD.title;
  END IF;

  -- Insert simple log entry
  INSERT INTO logs (
    action,
    entity_type,
    entity_id,
    user_email,
    old_values,
    new_values,
    description,
    category,
    metadata
  ) VALUES (
    action_type,
    'ticket',
    COALESCE(NEW.id, OLD.id),
    'system@internal.com', -- Simple fallback user
    CASE WHEN TG_OP = 'UPDATE' THEN to_jsonb(OLD) ELSE NULL END,
    CASE WHEN TG_OP != 'DELETE' THEN to_jsonb(NEW) ELSE NULL END,
    CASE 
      WHEN TG_OP = 'INSERT' THEN 'Ticket created: ' || ticket_title_val
      WHEN TG_OP = 'UPDATE' AND OLD.status IS DISTINCT FROM NEW.status THEN 
        'Status changed from ' || OLD.status || ' to ' || NEW.status
      WHEN TG_OP = 'UPDATE' THEN 'Ticket updated: ' || ticket_title_val
      WHEN TG_OP = 'DELETE' THEN 'Ticket deleted: ' || ticket_title_val
    END,
    'tickets',
    jsonb_build_object(
      'ticket_number', ticket_number_val,
      'title', ticket_title_val
    )
  );

  RETURN COALESCE(NEW, OLD);
EXCEPTION
  WHEN OTHERS THEN
    -- If logging fails, don't fail the main operation
    RAISE WARNING 'Failed to log ticket change: %', SQLERRM;
    RETURN COALESCE(NEW, OLD);
END;
$$ LANGUAGE plpgsql;

-- ===================================================================
-- 3. CREATE NEW SIMPLE TRIGGER
-- ===================================================================

CREATE TRIGGER simple_log_ticket_changes_trigger
  AFTER INSERT OR UPDATE OR DELETE ON tickets
  FOR EACH ROW EXECUTE PROCEDURE simple_log_ticket_changes();

-- ===================================================================
-- 4. VERIFY THE FIX
-- ===================================================================

-- Test query to make sure logs table is accessible
-- SELECT COUNT(*) FROM logs WHERE entity_type = 'ticket';