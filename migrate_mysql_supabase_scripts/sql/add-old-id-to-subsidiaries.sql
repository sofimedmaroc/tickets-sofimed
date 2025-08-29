-- Add old_id column to subsidiaries table for migration tracking
-- Run this in your Supabase SQL Editor

-- Add old_id column
ALTER TABLE subsidiaries 
ADD COLUMN old_id INTEGER;

-- Add index for performance
CREATE INDEX idx_subsidiaries_old_id ON subsidiaries(old_id);

-- Add unique constraint to prevent duplicate old_ids
ALTER TABLE subsidiaries 
ADD CONSTRAINT unique_subsidiaries_old_id UNIQUE (old_id);

-- Update existing subsidiaries with their old MySQL IDs
-- You'll need to manually map these or run a migration script

-- Example mapping (you'll need to adjust based on your actual data):
-- UPDATE subsidiaries SET old_id = 1 WHERE name = 'SOFIMED MAROC';
-- UPDATE subsidiaries SET old_id = 2 WHERE name = 'SOFIMED FREE ZONE';
-- UPDATE subsidiaries SET old_id = 3 WHERE name = 'PETRONACO';
-- etc.
