-- ===================================================================
-- ADD OLD_ID TO TICKETS TABLE FOR MIGRATION TRACKING
-- ===================================================================
-- This adds the old_id column to track original MySQL ticket IDs

-- Add old_id column to tickets table
ALTER TABLE tickets ADD COLUMN IF NOT EXISTS old_id INTEGER;

-- Create index for performance
CREATE INDEX IF NOT EXISTS idx_tickets_old_id ON tickets(old_id);

-- Add unique constraint to prevent duplicate old_id values
ALTER TABLE tickets ADD CONSTRAINT IF NOT EXISTS unique_tickets_old_id UNIQUE (old_id);

-- Verify the column was added
\d tickets;
