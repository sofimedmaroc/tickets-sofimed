-- ===================================================================
-- ADD PARTICIPANTS COLUMN TO TICKETS TABLE
-- ===================================================================
-- This adds a simple JSONB column to store participant information
-- directly in the tickets table for easier management.

-- Add participants column to tickets table
ALTER TABLE tickets 
ADD COLUMN IF NOT EXISTS participants JSONB DEFAULT '[]'::jsonb;

-- Create index for participants JSONB queries
CREATE INDEX IF NOT EXISTS idx_tickets_participants ON tickets USING GIN (participants);

-- Update the get_user_accessible_tickets function to work with new participants column
CREATE OR REPLACE FUNCTION get_user_accessible_tickets(p_user_id UUID)
RETURNS TABLE (
  id UUID,
  ticket_number TEXT,
  title TEXT,
  status TEXT,
  priority TEXT,
  department TEXT,
  subsidiary TEXT,
  created_by UUID,
  assigned_to UUID,
  last_message_at TIMESTAMP WITH TIME ZONE,
  creator_name TEXT,
  creator_avatar TEXT,
  last_message_preview TEXT,
  unread_count INTEGER,
  created_at TIMESTAMP WITH TIME ZONE,
  participants JSONB
) AS $$
DECLARE
  user_profile RECORD;
BEGIN
  -- Get user profile
  SELECT p.* INTO user_profile FROM profiles p WHERE p.id = p_user_id;
  
  RETURN QUERY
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
    creator.full_name,
    creator.avatar_url,
    (
      SELECT tc.content 
      FROM ticket_comments tc 
      WHERE tc.ticket_id = t.id 
      ORDER BY tc.created_at DESC 
      LIMIT 1
    ),
    t.unread_count,
    t.created_at,
    COALESCE(t.participants, '[]'::jsonb)
  FROM tickets t
  LEFT JOIN profiles creator ON t.created_by = creator.id
  WHERE 
    -- User is creator or assignee
    (t.created_by = p_user_id OR t.assigned_to = p_user_id)
    OR
    -- User is in participants as individual user
    (COALESCE(t.participants, '[]'::jsonb) @> jsonb_build_array(jsonb_build_object('type', 'user', 'value', p_user_id::text)))
    OR
    -- User's department is in participants
    (COALESCE(t.participants, '[]'::jsonb) @> jsonb_build_array(jsonb_build_object('type', 'department', 'value', user_profile.department)))
    OR
    -- User's subsidiary is in participants
    (COALESCE(t.participants, '[]'::jsonb) @> jsonb_build_array(jsonb_build_object('type', 'subsidiary', 'value', user_profile.subsidiary)))
    OR
    -- Admins can see everything
    (user_profile.role = 'admin')
  ORDER BY t.last_message_at DESC NULLS LAST, t.created_at DESC;
END;
$$ LANGUAGE plpgsql;

-- Function to check if user can access ticket with new participants column
CREATE OR REPLACE FUNCTION can_user_access_ticket_simple(p_ticket_id UUID, p_user_id UUID)
RETURNS BOOLEAN AS $$
DECLARE
  user_profile RECORD;
  ticket_record RECORD;
BEGIN
  -- Get user profile
  SELECT * INTO user_profile FROM profiles WHERE id = p_user_id;
  
  -- Get ticket
  SELECT * INTO ticket_record FROM tickets WHERE id = p_ticket_id;
  
  IF NOT FOUND THEN
    RETURN false;
  END IF;
  
  -- Check if user is ticket creator or assignee
  IF ticket_record.created_by = p_user_id OR ticket_record.assigned_to = p_user_id THEN
    RETURN true;
  END IF;
  
  -- Check if user is in participants as individual user
  IF ticket_record.participants @> jsonb_build_array(jsonb_build_object('type', 'user', 'value', p_user_id::text)) THEN
    RETURN true;
  END IF;
  
  -- Check if user's department is in participants
  IF ticket_record.participants @> jsonb_build_array(jsonb_build_object('type', 'department', 'value', user_profile.department)) THEN
    RETURN true;
  END IF;
  
  -- Check if user's subsidiary is in participants
  IF ticket_record.participants @> jsonb_build_array(jsonb_build_object('type', 'subsidiary', 'value', user_profile.subsidiary)) THEN
    RETURN true;
  END IF;
  
  -- Admins can see everything
  IF user_profile.role = 'admin' THEN
    RETURN true;
  END IF;
  
  RETURN false;
END;
$$ LANGUAGE plpgsql;

-- Function to add participant to ticket
CREATE OR REPLACE FUNCTION add_participant_simple(
  p_ticket_id UUID,
  p_type TEXT, -- 'user', 'department', 'subsidiary'
  p_value TEXT
)
RETURNS BOOLEAN AS $$
DECLARE
  new_participant JSONB;
  current_participants JSONB;
BEGIN
  -- Validate type
  IF p_type NOT IN ('user', 'department', 'subsidiary') THEN
    RETURN false;
  END IF;
  
  -- Create new participant object
  new_participant := jsonb_build_object('type', p_type, 'value', p_value);
  
  -- Get current participants
  SELECT participants INTO current_participants FROM tickets WHERE id = p_ticket_id;
  
  -- Check if participant already exists
  IF current_participants @> jsonb_build_array(new_participant) THEN
    RETURN true; -- Already exists, consider it success
  END IF;
  
  -- Add new participant
  UPDATE tickets 
  SET participants = participants || jsonb_build_array(new_participant)
  WHERE id = p_ticket_id;
  
  RETURN true;
END;
$$ LANGUAGE plpgsql;

-- Function to remove participant from ticket
CREATE OR REPLACE FUNCTION remove_participant_simple(
  p_ticket_id UUID,
  p_type TEXT,
  p_value TEXT
)
RETURNS BOOLEAN AS $$
DECLARE
  participant_to_remove JSONB;
  updated_participants JSONB;
BEGIN
  -- Create participant object to remove
  participant_to_remove := jsonb_build_object('type', p_type, 'value', p_value);
  
  -- Remove the participant from the array
  UPDATE tickets 
  SET participants = (
    SELECT jsonb_agg(participant)
    FROM jsonb_array_elements(participants) AS participant
    WHERE participant != participant_to_remove
  )
  WHERE id = p_ticket_id;
  
  RETURN true;
END;
$$ LANGUAGE plpgsql;

-- Function to get resolved participant details
CREATE OR REPLACE FUNCTION get_ticket_participant_details(p_ticket_id UUID)
RETURNS TABLE (
  participant_type TEXT,
  participant_value TEXT,
  user_id UUID,
  user_name TEXT,
  user_email TEXT,
  user_avatar TEXT,
  user_role TEXT,
  department_name TEXT,
  subsidiary_name TEXT
) AS $$
BEGIN
  RETURN QUERY
  SELECT 
    (participant->>'type')::TEXT as participant_type,
    (participant->>'value')::TEXT as participant_value,
    CASE 
      WHEN participant->>'type' = 'user' THEN (participant->>'value')::UUID
      ELSE NULL 
    END as user_id,
    CASE 
      WHEN participant->>'type' = 'user' THEN p.full_name
      ELSE NULL 
    END as user_name,
    CASE 
      WHEN participant->>'type' = 'user' THEN p.email
      ELSE NULL 
    END as user_email,
    CASE 
      WHEN participant->>'type' = 'user' THEN p.avatar_url
      ELSE NULL 
    END as user_avatar,
    CASE 
      WHEN participant->>'type' = 'user' THEN p.role
      ELSE NULL 
    END as user_role,
    CASE 
      WHEN participant->>'type' = 'department' THEN participant->>'value'
      ELSE NULL 
    END as department_name,
    CASE 
      WHEN participant->>'type' = 'subsidiary' THEN participant->>'value'
      ELSE NULL 
    END as subsidiary_name
  FROM tickets t
  CROSS JOIN jsonb_array_elements(COALESCE(t.participants, '[]'::jsonb)) AS participant
  LEFT JOIN profiles p ON (participant->>'type' = 'user' AND p.id = (participant->>'value')::UUID)
  WHERE t.id = p_ticket_id;
END;
$$ LANGUAGE plpgsql;

-- Example data structure for participants:
-- [
--   {"type": "user", "value": "user-uuid-1"},
--   {"type": "user", "value": "user-uuid-2"},
--   {"type": "department", "value": "IT Support"},
--   {"type": "subsidiary", "value": "Tech Corp"}
-- ]