-- Simple fix to add participants column and update existing tickets
-- This is a minimal script that should work even without complex SQL functions

-- Add participants column if it doesn't exist
DO $$ 
BEGIN
    IF NOT EXISTS (SELECT 1 FROM information_schema.columns 
                   WHERE table_name = 'tickets' AND column_name = 'participants') THEN
        ALTER TABLE tickets ADD COLUMN participants JSONB DEFAULT '[]'::jsonb;
        CREATE INDEX idx_tickets_participants ON tickets USING GIN (participants);
    END IF;
END $$;

-- Update any tickets that have NULL participants to empty array
UPDATE tickets 
SET participants = '[]'::jsonb 
WHERE participants IS NULL;

-- Simple function to add participants (fallback)
CREATE OR REPLACE FUNCTION add_participant_simple(
  p_ticket_id UUID,
  p_type TEXT,
  p_value TEXT
)
RETURNS BOOLEAN AS $$
DECLARE
  current_participants JSONB;
  new_participant JSONB;
BEGIN
  -- Get current participants
  SELECT COALESCE(participants, '[]'::jsonb) INTO current_participants 
  FROM tickets WHERE id = p_ticket_id;
  
  -- Create new participant
  new_participant := jsonb_build_object('type', p_type, 'value', p_value);
  
  -- Check if already exists
  IF current_participants @> jsonb_build_array(new_participant) THEN
    RETURN true;
  END IF;
  
  -- Add participant
  UPDATE tickets 
  SET participants = current_participants || jsonb_build_array(new_participant)
  WHERE id = p_ticket_id;
  
  RETURN true;
END;
$$ LANGUAGE plpgsql;

-- Simple function to remove participants
CREATE OR REPLACE FUNCTION remove_participant_simple(
  p_ticket_id UUID,
  p_type TEXT,
  p_value TEXT
)
RETURNS BOOLEAN AS $$
DECLARE
  participant_to_remove JSONB;
BEGIN
  participant_to_remove := jsonb_build_object('type', p_type, 'value', p_value);
  
  UPDATE tickets 
  SET participants = (
    SELECT COALESCE(jsonb_agg(participant), '[]'::jsonb)
    FROM jsonb_array_elements(COALESCE(participants, '[]'::jsonb)) AS participant
    WHERE participant != participant_to_remove
  )
  WHERE id = p_ticket_id;
  
  RETURN true;
END;
$$ LANGUAGE plpgsql;