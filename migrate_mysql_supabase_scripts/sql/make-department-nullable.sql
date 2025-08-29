-- Make department column nullable in profiles table
-- Run this in your Supabase SQL Editor

-- Alter the department column to be nullable
ALTER TABLE profiles 
ALTER COLUMN department DROP NOT NULL;

-- Add a comment to document the change
COMMENT ON COLUMN profiles.department IS 'Department name - nullable for migration compatibility';
