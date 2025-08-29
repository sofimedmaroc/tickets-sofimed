-- Add old_id column to stock_categories table for migration tracking
-- Run this in your Supabase SQL Editor

-- Add old_id column
ALTER TABLE stock_categories 
ADD COLUMN old_id INTEGER;

-- Add index for performance
CREATE INDEX idx_stock_categories_old_id ON stock_categories(old_id);

-- Update existing categories with their old MySQL IDs
-- You'll need to manually map these or run a migration script

-- Example mapping (you'll need to adjust based on your actual data):
-- UPDATE stock_categories SET old_id = 1 WHERE name = 'Imprimantes';
-- UPDATE stock_categories SET old_id = 2 WHERE name = 'Portable';
-- UPDATE stock_categories SET old_id = 3 WHERE name = 'Unité Centrale';
-- etc.

-- Add unique constraint to prevent duplicate old_ids
ALTER TABLE stock_categories 
ADD CONSTRAINT unique_old_id UNIQUE (old_id);
