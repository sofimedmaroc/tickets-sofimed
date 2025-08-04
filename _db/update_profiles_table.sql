  -- Update script to modify profiles table for demo purposes
  -- Run this in your Supabase SQL Editor to fix the foreign key issue

  -- Step 1: Drop the existing foreign key constraint
  ALTER TABLE profiles DROP CONSTRAINT IF EXISTS profiles_id_fkey;

  -- Step 2: Drop the existing table and recreate (if needed)
  -- WARNING: This will delete existing data
  -- DROP TABLE IF EXISTS profiles CASCADE;

  -- Step 3: Recreate the profiles table without foreign key constraint
  -- (Alternative approach - only run if you want to start fresh)
  /*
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
  */

  -- Step 4: Add indexes for performance
  CREATE INDEX IF NOT EXISTS idx_profiles_email ON profiles(email);
  CREATE INDEX IF NOT EXISTS idx_profiles_department ON profiles(department);
  CREATE INDEX IF NOT EXISTS idx_profiles_role ON profiles(role);

  -- Success message
  SELECT 'Profiles table updated successfully! Foreign key constraint removed.' AS message; 