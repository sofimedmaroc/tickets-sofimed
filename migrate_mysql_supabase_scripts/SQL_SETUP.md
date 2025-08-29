# SQL Setup Guide for Supabase

This guide will help you set up the required SQL functions and tables in your Supabase project.

## Prerequisites

1. Access to your Supabase project dashboard
2. Ability to run SQL commands in the Supabase SQL Editor

## Setup Steps

### Step 1: Create the exec_sql Function (Optional)

If you want to use the advanced migration scripts that can create tables dynamically, run this in your Supabase SQL Editor:

```sql
-- Create the exec_sql function for Supabase
-- Run this in your Supabase SQL Editor

-- Function to execute raw SQL (for admin operations)
CREATE OR REPLACE FUNCTION exec_sql(sql text)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
BEGIN
  EXECUTE sql;
END;
$$;

-- Grant execute permission to authenticated users
GRANT EXECUTE ON FUNCTION exec_sql(text) TO authenticated;

-- Grant execute permission to service_role
GRANT EXECUTE ON FUNCTION exec_sql(text) TO service_role;
```

**Note:** This function allows executing raw SQL and should be used carefully. It's optional - you can also create tables manually.

### Step 2: Create the Categories Table

Run this SQL in your Supabase SQL Editor to create the categories table and insert the initial data:

```sql
-- Create categories table for ticket system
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

-- Insert the new categories
INSERT INTO categories (name, description, is_active) VALUES
  ('Odoo/Open', 'Odoo and Open Source related issues', true),
  ('Office 365', 'Microsoft Office 365 related issues', true),
  ('Support IT', 'General IT support issues', true),
  ('Autre', 'Other miscellaneous issues', true)
ON CONFLICT (name) DO UPDATE SET
  description = EXCLUDED.description,
  is_active = EXCLUDED.is_active,
  updated_at = NOW();

-- Insert legacy categories as inactive (for reference)
INSERT INTO categories (name, description, is_active) VALUES
  ('IT Support', 'Legacy category: IT Support', false),
  ('HR', 'Legacy category: HR', false),
  ('Finance', 'Legacy category: Finance', false),
  ('Facilities', 'Legacy category: Facilities', false),
  ('Marketing', 'Legacy category: Marketing', false),
  ('Operations', 'Legacy category: Operations', false),
  ('General', 'Legacy category: General', false)
ON CONFLICT (name) DO UPDATE SET
  description = EXCLUDED.description,
  is_active = EXCLUDED.is_active,
  updated_at = NOW();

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
```

## Migration Options

### Option 1: Use the Simple Migration Script (Recommended)

If you've created the categories table manually using the SQL above:

```bash
npm run migrate:categories-simple
```

### Option 2: Use the Advanced Migration Script

If you've created the exec_sql function and want automatic table creation:

```bash
npm run migrate:categories
```

## Verification

After running the migration, you can verify the data in your Supabase dashboard:

1. Go to your Supabase project dashboard
2. Navigate to Table Editor
3. Select the `categories` table
4. You should see all the categories with their status

## Troubleshooting

### Error: "relation 'categories' does not exist"

This means the categories table hasn't been created yet. Run the SQL from Step 2 in your Supabase SQL Editor.

### Error: "function exec_sql does not exist"

This means the exec_sql function hasn't been created. Either:
1. Run the SQL from Step 1 to create it, or
2. Use the simple migration script: `npm run migrate:categories-simple`

### Permission Errors

Make sure you're using the Service Role Key in your configuration, not the anon key.

## Next Steps

After setting up the categories table:

1. Test the migration scripts
2. Update your ticket dialog component
3. Create additional static data tables as needed
