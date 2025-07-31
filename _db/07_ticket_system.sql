-- ===================================================================
-- TICKET SYSTEM - COMPLETE TICKET MANAGEMENT WITH ACCESS CONTROL
-- ===================================================================
-- This file contains all tables and functions related to the ticket system
-- including visibility control, tagging, mentions, and access management.
--
-- Prerequisites: 
-- - profiles table must exist (from 01_profiles.sql)
-- - update_updated_at_column() function must exist
-- ===================================================================

-- ===================================================================
-- 1. CORE TICKETS TABLE
-- ===================================================================

-- Main tickets table to store support tickets
CREATE TABLE IF NOT EXISTS tickets (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  ticket_number TEXT UNIQUE NOT NULL, -- Auto-generated ticket number (e.g., TKT-2024-001)
  
  -- Ticket details
  title TEXT NOT NULL,
  description TEXT NOT NULL,
  
  -- Priority and status
  priority TEXT NOT NULL DEFAULT 'medium' CHECK (priority IN ('low', 'medium', 'high', 'urgent')),
  status TEXT NOT NULL DEFAULT 'open' CHECK (status IN ('open', 'in_progress', 'pending', 'resolved', 'closed', 'cancelled')),
  
  -- Category and type
  category TEXT NOT NULL, -- e.g., 'IT Support', 'HR', 'Facilities', 'Finance'
  subcategory TEXT, -- e.g., 'Hardware', 'Software', 'Network'
  ticket_type TEXT NOT NULL DEFAULT 'request' CHECK (ticket_type IN ('request', 'incident', 'problem', 'change')),
  
  -- Relationships
  created_by UUID REFERENCES profiles(id) NOT NULL,
  assigned_to UUID REFERENCES profiles(id),
  department TEXT NOT NULL, -- Department that created the ticket
  subsidiary TEXT NOT NULL, -- Subsidiary that created the ticket
  
  -- Resolution details
  resolution TEXT,
  resolution_notes TEXT,
  
  -- SLA and timing
  due_date TIMESTAMP WITH TIME ZONE,
  resolved_at TIMESTAMP WITH TIME ZONE,
  closed_at TIMESTAMP WITH TIME ZONE,
  
  -- Chat-style enhancements
  last_message_at TIMESTAMP WITH TIME ZONE,
  last_message_by UUID REFERENCES profiles(id),
  unread_count INTEGER DEFAULT 0,
  
  -- Additional metadata
  tags TEXT[], -- Array of tags for categorization
  attachments JSONB DEFAULT '[]'::jsonb, -- Store file references
  custom_fields JSONB DEFAULT '{}'::jsonb, -- Flexible custom fields
  
  -- Timestamps
  created_at TIMESTAMP WITH TIME ZONE DEFAULT TIMEZONE('utc'::text, NOW()) NOT NULL,
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT TIMEZONE('utc'::text, NOW()) NOT NULL
);

-- Indexes for performance
CREATE INDEX IF NOT EXISTS idx_tickets_created_by ON tickets(created_by);
CREATE INDEX IF NOT EXISTS idx_tickets_assigned_to ON tickets(assigned_to);
CREATE INDEX IF NOT EXISTS idx_tickets_status ON tickets(status);
CREATE INDEX IF NOT EXISTS idx_tickets_priority ON tickets(priority);
CREATE INDEX IF NOT EXISTS idx_tickets_department ON tickets(department);
CREATE INDEX IF NOT EXISTS idx_tickets_subsidiary ON tickets(subsidiary);
CREATE INDEX IF NOT EXISTS idx_tickets_created_at ON tickets(created_at);
CREATE INDEX IF NOT EXISTS idx_tickets_ticket_number ON tickets(ticket_number);
CREATE INDEX IF NOT EXISTS idx_tickets_last_message_at ON tickets(last_message_at);

-- ===================================================================
-- 2. TICKET COMMENTS TABLE
-- ===================================================================

-- Comments table for ticket conversations
CREATE TABLE IF NOT EXISTS ticket_comments (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  ticket_id UUID REFERENCES tickets(id) ON DELETE CASCADE NOT NULL,
  user_id UUID REFERENCES profiles(id) NOT NULL,
  
  -- Comment content
  content TEXT NOT NULL,
  content_html TEXT, -- Rich text HTML content
  is_internal BOOLEAN DEFAULT false, -- Internal comments only visible to agents/admins
  
  -- Attachments
  attachments JSONB DEFAULT '[]'::jsonb,
  
  -- Timestamps
  created_at TIMESTAMP WITH TIME ZONE DEFAULT TIMEZONE('utc'::text, NOW()) NOT NULL,
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT TIMEZONE('utc'::text, NOW()) NOT NULL
);

-- Indexes
CREATE INDEX IF NOT EXISTS idx_ticket_comments_ticket_id ON ticket_comments(ticket_id);
CREATE INDEX IF NOT EXISTS idx_ticket_comments_user_id ON ticket_comments(user_id);
CREATE INDEX IF NOT EXISTS idx_ticket_comments_created_at ON ticket_comments(created_at);

-- ===================================================================
-- 3. TICKET PARTICIPANTS (ACCESS CONTROL)
-- ===================================================================

-- Table to track who can see and interact with a ticket
CREATE TABLE IF NOT EXISTS ticket_participants (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  ticket_id UUID REFERENCES tickets(id) ON DELETE CASCADE NOT NULL,
  participant_type TEXT NOT NULL CHECK (participant_type IN ('user', 'department', 'role')),
  
  -- For individual users
  user_id UUID REFERENCES profiles(id),
  
  -- For department-wide access
  department TEXT,
  subsidiary TEXT,
  
  -- For role-based access (all admins, all agents, etc.)
  role TEXT CHECK (role IN ('user', 'agent', 'admin')),
  
  -- Permissions
  can_view BOOLEAN DEFAULT true,
  can_comment BOOLEAN DEFAULT true,
  can_edit BOOLEAN DEFAULT false,
  
  -- Who added this participant and when
  added_by UUID REFERENCES profiles(id) NOT NULL,
  added_at TIMESTAMP WITH TIME ZONE DEFAULT TIMEZONE('utc'::text, NOW()) NOT NULL,
  
  -- Ensure no duplicate participants
  UNIQUE(ticket_id, participant_type, user_id, department, role)
);

-- Indexes for performance
CREATE INDEX IF NOT EXISTS idx_ticket_participants_ticket_id ON ticket_participants(ticket_id);
CREATE INDEX IF NOT EXISTS idx_ticket_participants_user_id ON ticket_participants(user_id);
CREATE INDEX IF NOT EXISTS idx_ticket_participants_department ON ticket_participants(department);

-- ===================================================================
-- 4. TICKET MENTIONS/TAGS
-- ===================================================================

-- Table to track @mentions and tags in ticket comments
CREATE TABLE IF NOT EXISTS ticket_mentions (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  ticket_id UUID REFERENCES tickets(id) ON DELETE CASCADE NOT NULL,
  comment_id UUID REFERENCES ticket_comments(id) ON DELETE CASCADE,
  
  mention_type TEXT NOT NULL CHECK (mention_type IN ('user', 'department', 'role')),
  
  -- What was mentioned
  mentioned_user_id UUID REFERENCES profiles(id),
  mentioned_department TEXT,
  mentioned_role TEXT CHECK (mentioned_role IN ('user', 'agent', 'admin')),
  
  -- Who did the mentioning
  mentioned_by UUID REFERENCES profiles(id) NOT NULL,
  mentioned_at TIMESTAMP WITH TIME ZONE DEFAULT TIMEZONE('utc'::text, NOW()) NOT NULL,
  
  -- Context
  context_text TEXT, -- The actual @mention text from the comment
  
  UNIQUE(ticket_id, comment_id, mention_type, mentioned_user_id, mentioned_department, mentioned_role)
);

-- Indexes
CREATE INDEX IF NOT EXISTS idx_ticket_mentions_ticket_id ON ticket_mentions(ticket_id);
CREATE INDEX IF NOT EXISTS idx_ticket_mentions_user_id ON ticket_mentions(mentioned_user_id);
CREATE INDEX IF NOT EXISTS idx_ticket_mentions_department ON ticket_mentions(mentioned_department);

-- ===================================================================
-- 5. MESSAGE READ STATUS
-- ===================================================================

-- Table to track which messages have been read by whom
CREATE TABLE IF NOT EXISTS message_read_status (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  comment_id UUID REFERENCES ticket_comments(id) ON DELETE CASCADE NOT NULL,
  user_id UUID REFERENCES profiles(id) NOT NULL,
  read_at TIMESTAMP WITH TIME ZONE DEFAULT TIMEZONE('utc'::text, NOW()) NOT NULL,
  
  -- Ensure one read status per user per comment
  UNIQUE(comment_id, user_id)
);

-- Indexes for performance
CREATE INDEX IF NOT EXISTS idx_message_read_status_comment_id ON message_read_status(comment_id);
CREATE INDEX IF NOT EXISTS idx_message_read_status_user_id ON message_read_status(user_id);

-- ===================================================================
-- 6. TICKET SYSTEM FUNCTIONS
-- ===================================================================

-- Function to generate ticket number
CREATE OR REPLACE FUNCTION generate_ticket_number()
RETURNS TEXT AS $$
DECLARE
  year_part TEXT;
  sequence_num INTEGER;
  ticket_num TEXT;
BEGIN
  year_part := EXTRACT(YEAR FROM NOW())::TEXT;
  
  -- Get the next sequence number for this year
  SELECT COALESCE(MAX(
    CASE 
      WHEN ticket_number ~ ('^TKT-' || year_part || '-\d+$')
      THEN CAST(SPLIT_PART(ticket_number, '-', 3) AS INTEGER)
      ELSE 0
    END
  ), 0) + 1
  INTO sequence_num
  FROM tickets;
  
  ticket_num := 'TKT-' || year_part || '-' || LPAD(sequence_num::TEXT, 4, '0');
  
  RETURN ticket_num;
END;
$$ LANGUAGE plpgsql;

-- Function to check if a user can access a ticket
CREATE OR REPLACE FUNCTION can_user_access_ticket(p_ticket_id UUID, p_user_id UUID)
RETURNS BOOLEAN AS $$
DECLARE
  user_profile RECORD;
  has_access BOOLEAN := false;
BEGIN
  -- Get user profile
  SELECT * INTO user_profile FROM profiles WHERE id = p_user_id;
  
  -- Check if user is ticket creator or assignee
  SELECT EXISTS(
    SELECT 1 FROM tickets 
    WHERE id = p_ticket_id 
    AND (created_by = p_user_id OR assigned_to = p_user_id)
  ) INTO has_access;
  
  IF has_access THEN RETURN true; END IF;
  
  -- Check if user is explicitly added as participant
  SELECT EXISTS(
    SELECT 1 FROM ticket_participants 
    WHERE ticket_id = p_ticket_id 
    AND participant_type = 'user' 
    AND user_id = p_user_id
    AND can_view = true
  ) INTO has_access;
  
  IF has_access THEN RETURN true; END IF;
  
  -- Check department-wide access
  SELECT EXISTS(
    SELECT 1 FROM ticket_participants 
    WHERE ticket_id = p_ticket_id 
    AND participant_type = 'department' 
    AND department = user_profile.department
    AND (subsidiary IS NULL OR subsidiary = user_profile.subsidiary)
    AND can_view = true
  ) INTO has_access;
  
  IF has_access THEN RETURN true; END IF;
  
  -- Check role-based access
  SELECT EXISTS(
    SELECT 1 FROM ticket_participants 
    WHERE ticket_id = p_ticket_id 
    AND participant_type = 'role' 
    AND role = user_profile.role
    AND can_view = true
  ) INTO has_access;
  
  IF has_access THEN RETURN true; END IF;
  
  -- Admins can see everything by default
  IF user_profile.role = 'admin' THEN RETURN true; END IF;
  
  RETURN false;
END;
$$ LANGUAGE plpgsql;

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

-- Function to get tickets accessible to a user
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
  created_at TIMESTAMP WITH TIME ZONE
) AS $$
BEGIN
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
      SELECT content 
      FROM ticket_comments tc 
      WHERE tc.ticket_id = t.id 
      ORDER BY tc.created_at DESC 
      LIMIT 1
    ),
    t.unread_count,
    t.created_at
  FROM tickets t
  LEFT JOIN profiles creator ON t.created_by = creator.id
  WHERE can_user_access_ticket(t.id, p_user_id) = true
  ORDER BY t.last_message_at DESC NULLS LAST, t.created_at DESC;
END;
$$ LANGUAGE plpgsql;

-- ===================================================================
-- 7. TRIGGER FUNCTIONS
-- ===================================================================

-- Trigger to auto-generate ticket number
CREATE OR REPLACE FUNCTION set_ticket_number()
RETURNS TRIGGER AS $$
BEGIN
  IF NEW.ticket_number IS NULL OR NEW.ticket_number = '' THEN
    NEW.ticket_number := generate_ticket_number();
  END IF;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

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

-- Function to automatically add participants when they're mentioned
CREATE OR REPLACE FUNCTION handle_ticket_mentions()
RETURNS TRIGGER AS $$
DECLARE
  mention_record RECORD;
BEGIN
  -- For each mention in ticket_mentions table for this comment
  FOR mention_record IN 
    SELECT * FROM ticket_mentions 
    WHERE comment_id = NEW.id
  LOOP
    -- Add individual users as participants
    IF mention_record.mention_type = 'user' THEN
      INSERT INTO ticket_participants (
        ticket_id, participant_type, user_id, added_by, can_view, can_comment
      ) VALUES (
        NEW.ticket_id, 'user', mention_record.mentioned_user_id, NEW.user_id, true, true
      ) ON CONFLICT DO NOTHING;
    END IF;
    
    -- Add department access
    IF mention_record.mention_type = 'department' THEN
      INSERT INTO ticket_participants (
        ticket_id, participant_type, department, added_by, can_view, can_comment
      ) VALUES (
        NEW.ticket_id, 'department', mention_record.mentioned_department, NEW.user_id, true, true
      ) ON CONFLICT DO NOTHING;
    END IF;
    
    -- Add role-based access
    IF mention_record.mention_type = 'role' THEN
      INSERT INTO ticket_participants (
        ticket_id, participant_type, role, added_by, can_view, can_comment
      ) VALUES (
        NEW.ticket_id, 'role', mention_record.mentioned_role, NEW.user_id, true, true
      ) ON CONFLICT DO NOTHING;
    END IF;
  END LOOP;
  
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- ===================================================================
-- 8. TRIGGERS
-- ===================================================================

-- Drop triggers if they exist, then create them
DROP TRIGGER IF EXISTS trigger_set_ticket_number ON tickets;
DROP TRIGGER IF EXISTS update_tickets_updated_at ON tickets;
DROP TRIGGER IF EXISTS update_ticket_comments_updated_at ON ticket_comments;
DROP TRIGGER IF EXISTS trigger_update_ticket_last_message ON ticket_comments;
DROP TRIGGER IF EXISTS trigger_handle_ticket_mentions ON ticket_comments;

-- Trigger to auto-generate ticket number
CREATE TRIGGER trigger_set_ticket_number
  BEFORE INSERT ON tickets
  FOR EACH ROW EXECUTE PROCEDURE set_ticket_number();

-- Create update_updated_at_column function if it doesn't exist
CREATE OR REPLACE FUNCTION update_updated_at_column()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = TIMEZONE('utc'::text, NOW());
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- Update timestamp triggers
CREATE TRIGGER update_tickets_updated_at
  BEFORE UPDATE ON tickets
  FOR EACH ROW EXECUTE PROCEDURE update_updated_at_column();

CREATE TRIGGER update_ticket_comments_updated_at
  BEFORE UPDATE ON ticket_comments
  FOR EACH ROW EXECUTE PROCEDURE update_updated_at_column();

-- Trigger to update last message info
CREATE TRIGGER trigger_update_ticket_last_message
  AFTER INSERT ON ticket_comments
  FOR EACH ROW EXECUTE PROCEDURE update_ticket_last_message();

-- Trigger to handle mentions after comment insert
CREATE TRIGGER trigger_handle_ticket_mentions
  AFTER INSERT ON ticket_comments
  FOR EACH ROW EXECUTE PROCEDURE handle_ticket_mentions();

-- ===================================================================
-- 9. VIEWS
-- ===================================================================

-- View for ticket conversation with all messages
CREATE OR REPLACE VIEW ticket_conversation AS
SELECT 
  tc.id as message_id,
  tc.ticket_id,
  tc.content,
  tc.content_html,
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

-- ===================================================================
-- DEPLOYMENT COMPLETE
-- ===================================================================

-- Sample usage:
-- SELECT * FROM get_user_accessible_tickets('user-uuid');
-- SELECT can_user_access_ticket('ticket-uuid', 'user-uuid');
-- SELECT * FROM ticket_conversation WHERE ticket_id = 'ticket-uuid';