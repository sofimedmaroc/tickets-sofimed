-- ===================================================================
-- INTERNAL TICKET SYSTEM - COMPLETE DATABASE SCHEMA
-- ===================================================================
-- This file contains the complete database schema for the chat-style
-- internal ticket system. Execute this entire file to set up the
-- database structure.
--
-- Deployment order:
-- 1. Profiles (user management)
-- 2. Tickets (core ticket system)
-- 3. Logs (audit trail)
-- 4. Comments (chat/messaging)
-- 5. Chat enhancements (read status, views, functions)
-- ===================================================================

-- ===================================================================
-- 1. PROFILES TABLE
-- ===================================================================

-- Profiles table to store user data after Supabase Auth user creation
CREATE TABLE profiles (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  email TEXT UNIQUE NOT NULL,
  full_name TEXT NOT NULL,
  avatar_url TEXT,
  
  -- Department and organizational info
  department TEXT NOT NULL,
  subsidiary TEXT NOT NULL,
  job_title TEXT,
  phone_number TEXT,
  
  -- Role-based access control
  role TEXT NOT NULL DEFAULT 'user' CHECK (role IN ('user', 'agent', 'admin')),
  
  -- Status and metadata
  is_active BOOLEAN DEFAULT true,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT TIMEZONE('utc'::text, NOW()) NOT NULL,
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT TIMEZONE('utc'::text, NOW()) NOT NULL
);

-- Function to automatically create profile on user signup (for production with Supabase Auth)
-- Commented out for demo purposes - uncomment when using real Supabase Auth
/*
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS TRIGGER AS $$
BEGIN
  INSERT INTO public.profiles (id, email, full_name)
  VALUES (NEW.id, NEW.email, NEW.raw_user_meta_data->>'full_name');
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- Trigger to call the function on user creation
CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE PROCEDURE public.handle_new_user();
*/

-- Update timestamp trigger function (reused across tables)
CREATE OR REPLACE FUNCTION update_updated_at_column()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = TIMEZONE('utc'::text, NOW());
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- Apply update timestamp trigger to profiles
CREATE TRIGGER update_profiles_updated_at
  BEFORE UPDATE ON profiles
  FOR EACH ROW EXECUTE PROCEDURE update_updated_at_column();

-- ===================================================================
-- 2. TICKETS TABLE
-- ===================================================================

-- Tickets table to store support tickets
CREATE TABLE tickets (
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
  
  -- Additional metadata
  tags TEXT[], -- Array of tags for categorization
  attachments JSONB DEFAULT '[]'::jsonb, -- Store file references
  custom_fields JSONB DEFAULT '{}'::jsonb, -- Flexible custom fields
  
  -- Timestamps
  created_at TIMESTAMP WITH TIME ZONE DEFAULT TIMEZONE('utc'::text, NOW()) NOT NULL,
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT TIMEZONE('utc'::text, NOW()) NOT NULL
);

-- Indexes for performance
CREATE INDEX idx_tickets_created_by ON tickets(created_by);
CREATE INDEX idx_tickets_assigned_to ON tickets(assigned_to);
CREATE INDEX idx_tickets_status ON tickets(status);
CREATE INDEX idx_tickets_priority ON tickets(priority);
CREATE INDEX idx_tickets_department ON tickets(department);
CREATE INDEX idx_tickets_subsidiary ON tickets(subsidiary);
CREATE INDEX idx_tickets_created_at ON tickets(created_at);
CREATE INDEX idx_tickets_ticket_number ON tickets(ticket_number);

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

CREATE TRIGGER trigger_set_ticket_number
  BEFORE INSERT ON tickets
  FOR EACH ROW EXECUTE PROCEDURE set_ticket_number();

-- Update timestamp trigger for tickets
CREATE TRIGGER update_tickets_updated_at
  BEFORE UPDATE ON tickets
  FOR EACH ROW EXECUTE PROCEDURE update_updated_at_column();

-- ===================================================================
-- 3. LOGS TABLE
-- ===================================================================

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

-- ===================================================================
-- 4. TICKET COMMENTS TABLE
-- ===================================================================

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

-- ===================================================================
-- 5. CHAT ENHANCEMENTS
-- ===================================================================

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

-- ===================================================================
-- 6. DATABASE VIEWS
-- ===================================================================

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

-- ===================================================================
-- SCHEMA DEPLOYMENT COMPLETE
-- ===================================================================

-- Insert some sample data for testing (optional)
-- Uncomment the following sections if you want sample data

/*
-- Sample profiles
INSERT INTO profiles (id, email, full_name, department, subsidiary, role) VALUES
('11111111-1111-1111-1111-111111111111', 'admin@company.com', 'System Admin', 'IT', 'HQ', 'admin'),
('22222222-2222-2222-2222-222222222222', 'agent@company.com', 'Support Agent', 'Support', 'HQ', 'agent'),
('33333333-3333-3333-3333-333333333333', 'user@company.com', 'Regular User', 'Sales', 'Branch A', 'user');

-- Sample tickets
INSERT INTO tickets (title, description, category, created_by, department, subsidiary) VALUES
('Login Issue', 'Cannot access the system', 'IT Support', '33333333-3333-3333-3333-333333333333', 'Sales', 'Branch A'),
('New Hardware Request', 'Need a new laptop for development', 'IT Support', '33333333-3333-3333-3333-333333333333', 'Sales', 'Branch A');

-- Sample comments
INSERT INTO ticket_comments (ticket_id, user_id, content) 
SELECT id, '33333333-3333-3333-3333-333333333333', 'This is my initial problem description'
FROM tickets WHERE title = 'Login Issue' LIMIT 1;

INSERT INTO ticket_comments (ticket_id, user_id, content, is_internal) 
SELECT id, '22222222-2222-2222-2222-222222222222', 'Internal note: This looks like a password reset issue', true
FROM tickets WHERE title = 'Login Issue' LIMIT 1;
*/

-- ===================================================================
-- DEPLOYMENT VERIFICATION
-- ===================================================================

-- Run these queries to verify the deployment:
-- SELECT COUNT(*) as profile_count FROM profiles;
-- SELECT COUNT(*) as ticket_count FROM tickets;
-- SELECT COUNT(*) as comment_count FROM ticket_comments;
-- SELECT COUNT(*) as log_count FROM logs;
-- SELECT * FROM ticket_chat_list LIMIT 5;
-- SELECT * FROM ticket_conversation LIMIT 5; 