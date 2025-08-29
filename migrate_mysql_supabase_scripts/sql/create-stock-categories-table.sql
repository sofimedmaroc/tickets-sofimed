-- Create stock_categories table for stock management
-- Run this in your Supabase SQL Editor

-- Create the stock_categories table
CREATE TABLE IF NOT EXISTS stock_categories (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  name TEXT UNIQUE NOT NULL,
  description TEXT,
  icon TEXT DEFAULT '📦',
  is_active BOOLEAN DEFAULT true,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT TIMEZONE('utc'::text, NOW()) NOT NULL,
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT TIMEZONE('utc'::text, NOW()) NOT NULL
);

-- Add indexes for performance
CREATE INDEX IF NOT EXISTS idx_stock_categories_name ON stock_categories(name);
CREATE INDEX IF NOT EXISTS idx_stock_categories_active ON stock_categories(is_active);
CREATE INDEX IF NOT EXISTS idx_stock_categories_icon ON stock_categories(icon);

-- Enable Row Level Security (RLS)
ALTER TABLE stock_categories ENABLE ROW LEVEL SECURITY;

-- Create RLS policies
-- Allow all authenticated users to read stock categories
CREATE POLICY "Allow authenticated users to read stock categories" ON stock_categories
  FOR SELECT USING (auth.role() = 'authenticated');

-- Allow service role to manage stock categories
CREATE POLICY "Allow service role to manage stock categories" ON stock_categories
  FOR ALL USING (auth.role() = 'service_role');

-- Grant permissions
GRANT ALL ON stock_categories TO authenticated;
GRANT ALL ON stock_categories TO service_role;
