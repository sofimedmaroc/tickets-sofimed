-- Create categories table for ticket system (Simple version)
-- Run this in your Supabase SQL Editor

-- Create the categories table
CREATE TABLE IF NOT EXISTS categories (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  name TEXT UNIQUE NOT NULL,
  description TEXT,
  is_active BOOLEAN DEFAULT true,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT TIMEZONE('utc'::text, NOW()) NOT NULL,
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT TIMEZONE('utc'::text, NOW()) NOT NULL
);

-- Add indexes for performance
CREATE INDEX IF NOT EXISTS idx_categories_name ON categories(name);
CREATE INDEX IF NOT EXISTS idx_categories_active ON categories(is_active);

-- Enable Row Level Security (RLS)
ALTER TABLE categories ENABLE ROW LEVEL SECURITY;

-- Create RLS policies
-- Allow all authenticated users to read categories
CREATE POLICY "Allow authenticated users to read categories" ON categories
  FOR SELECT USING (auth.role() = 'authenticated');

-- Allow service role to manage categories
CREATE POLICY "Allow service role to manage categories" ON categories
  FOR ALL USING (auth.role() = 'service_role');

-- Grant permissions
GRANT ALL ON categories TO authenticated;
GRANT ALL ON categories TO service_role;
