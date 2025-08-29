-- Add old_id column to profiles table for migration tracking
-- Run this in your Supabase SQL Editor

-- Add old_id column
ALTER TABLE profiles 
ADD COLUMN old_id INTEGER;

-- Add index for performance
CREATE INDEX idx_profiles_old_id ON profiles(old_id);

-- Add unique constraint to prevent duplicate old_ids
ALTER TABLE profiles 
ADD CONSTRAINT unique_profiles_old_id UNIQUE (old_id);

-- Add comment to document the column
COMMENT ON COLUMN profiles.old_id IS 'Original MySQL user ID for migration tracking';
