-- ===================================================================
-- DROP TICKET SYSTEM - CLEANUP SCRIPT
-- ===================================================================
-- This file drops all ticket-related tables, views, functions, and triggers
-- Use this to clean up the ticket system before re-deploying or for testing
--
-- WARNING: This will permanently delete all ticket data!
-- Make sure to backup your data before running this script.
-- ===================================================================

-- ===================================================================
-- 1. DROP VIEWS FIRST (depend on tables)
-- ===================================================================

DROP VIEW IF EXISTS ticket_conversation;
DROP VIEW IF EXISTS ticket_chat_list;

-- ===================================================================
-- 2. DROP TRIGGERS (depend on functions and tables)
-- ===================================================================

DROP TRIGGER IF EXISTS trigger_set_ticket_number ON tickets;
DROP TRIGGER IF EXISTS update_tickets_updated_at ON tickets;
DROP TRIGGER IF EXISTS update_ticket_comments_updated_at ON ticket_comments;
DROP TRIGGER IF EXISTS trigger_update_ticket_last_message ON ticket_comments;
DROP TRIGGER IF EXISTS trigger_handle_ticket_mentions ON ticket_comments;

-- ===================================================================
-- 3. DROP TABLES (in reverse dependency order)
-- ===================================================================

-- Drop tables that reference other ticket tables first
DROP TABLE IF EXISTS message_read_status CASCADE;
DROP TABLE IF EXISTS ticket_mentions CASCADE;
DROP TABLE IF EXISTS ticket_participants CASCADE;
DROP TABLE IF EXISTS ticket_comments CASCADE;

-- Drop main tickets table last
DROP TABLE IF EXISTS tickets CASCADE;

-- ===================================================================
-- 4. DROP FUNCTIONS
-- ===================================================================

-- Drop ticket-specific functions
DROP FUNCTION IF EXISTS generate_ticket_number();
DROP FUNCTION IF EXISTS can_user_access_ticket(UUID, UUID);
DROP FUNCTION IF EXISTS mark_message_as_read(UUID, UUID);
DROP FUNCTION IF EXISTS mark_ticket_as_read(UUID, UUID);
DROP FUNCTION IF EXISTS get_user_accessible_tickets(UUID);
DROP FUNCTION IF EXISTS set_ticket_number();
DROP FUNCTION IF EXISTS update_ticket_last_message();
DROP FUNCTION IF EXISTS handle_ticket_mentions();

-- ===================================================================
-- 5. DROP INDEXES (if they still exist)
-- ===================================================================

-- Ticket indexes
DROP INDEX IF EXISTS idx_tickets_created_by;
DROP INDEX IF EXISTS idx_tickets_assigned_to;
DROP INDEX IF EXISTS idx_tickets_status;
DROP INDEX IF EXISTS idx_tickets_priority;
DROP INDEX IF EXISTS idx_tickets_department;
DROP INDEX IF EXISTS idx_tickets_subsidiary;
DROP INDEX IF EXISTS idx_tickets_created_at;
DROP INDEX IF EXISTS idx_tickets_ticket_number;
DROP INDEX IF EXISTS idx_tickets_last_message_at;

-- Ticket comments indexes
DROP INDEX IF EXISTS idx_ticket_comments_ticket_id;
DROP INDEX IF EXISTS idx_ticket_comments_user_id;
DROP INDEX IF EXISTS idx_ticket_comments_created_at;

-- Ticket participants indexes
DROP INDEX IF EXISTS idx_ticket_participants_ticket_id;
DROP INDEX IF EXISTS idx_ticket_participants_user_id;
DROP INDEX IF EXISTS idx_ticket_participants_department;

-- Ticket mentions indexes
DROP INDEX IF EXISTS idx_ticket_mentions_ticket_id;
DROP INDEX IF EXISTS idx_ticket_mentions_user_id;
DROP INDEX IF EXISTS idx_ticket_mentions_department;

-- Message read status indexes
DROP INDEX IF EXISTS idx_message_read_status_comment_id;
DROP INDEX IF EXISTS idx_message_read_status_user_id;

-- ===================================================================
-- CLEANUP COMPLETE
-- ===================================================================

-- Verify cleanup by checking if tables exist
-- Run these queries to confirm everything was dropped:

-- SELECT table_name 
-- FROM information_schema.tables 
-- WHERE table_schema = 'public' 
-- AND table_name LIKE '%ticket%' 
-- OR table_name = 'message_read_status';

-- SELECT routine_name 
-- FROM information_schema.routines 
-- WHERE routine_schema = 'public' 
-- AND routine_name LIKE '%ticket%';

-- SELECT viewname 
-- FROM pg_views 
-- WHERE schemaname = 'public' 
-- AND viewname LIKE '%ticket%';

NOTIFY pgsql, 'Ticket system cleanup completed';