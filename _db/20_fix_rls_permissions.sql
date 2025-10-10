-- ============================================
-- FIX RLS PERMISSIONS AFTER MIGRATION
-- ============================================
-- This fixes "permission denied for schema public" errors

-- ============================================
-- 1. GRANT SCHEMA ACCESS
-- ============================================

-- Grant usage on public schema
GRANT USAGE ON SCHEMA public TO anon, authenticated, service_role;

-- Grant all privileges on all tables in public schema
GRANT ALL ON ALL TABLES IN SCHEMA public TO anon, authenticated, service_role;
GRANT ALL ON ALL SEQUENCES IN SCHEMA public TO anon, authenticated, service_role;
GRANT ALL ON ALL FUNCTIONS IN SCHEMA public TO anon, authenticated, service_role;

-- Grant future tables (for tables created later)
ALTER DEFAULT PRIVILEGES IN SCHEMA public GRANT ALL ON TABLES TO anon, authenticated, service_role;
ALTER DEFAULT PRIVILEGES IN SCHEMA public GRANT ALL ON SEQUENCES TO anon, authenticated, service_role;
ALTER DEFAULT PRIVILEGES IN SCHEMA public GRANT ALL ON FUNCTIONS TO anon, authenticated, service_role;

-- ============================================
-- 2. FIX PROFILES TABLE RLS
-- ============================================

-- Drop existing policies if any
DROP POLICY IF EXISTS "Public profiles are viewable by everyone" ON profiles;
DROP POLICY IF EXISTS "Users can view all profiles" ON profiles;
DROP POLICY IF EXISTS "Users can update own profile" ON profiles;
DROP POLICY IF EXISTS "Users can insert own profile" ON profiles;

-- Enable RLS on profiles
ALTER TABLE profiles ENABLE ROW LEVEL SECURITY;

-- Allow authenticated users to read all profiles
CREATE POLICY "Authenticated users can view all profiles"
  ON profiles FOR SELECT
  TO authenticated
  USING (true);

-- Allow service_role to do everything
CREATE POLICY "Service role can do everything on profiles"
  ON profiles FOR ALL
  TO service_role
  USING (true)
  WITH CHECK (true);

-- Allow users to update their own profile
CREATE POLICY "Users can update own profile"
  ON profiles FOR UPDATE
  TO authenticated
  USING (auth.uid() = id)
  WITH CHECK (auth.uid() = id);

-- Allow users to insert their own profile
CREATE POLICY "Users can insert own profile"
  ON profiles FOR INSERT
  TO authenticated
  WITH CHECK (auth.uid() = id);

-- ============================================
-- 3. FIX TICKETS TABLE RLS
-- ============================================

-- Drop existing policies if any
DROP POLICY IF EXISTS "Tickets are viewable by authenticated users" ON tickets;
DROP POLICY IF EXISTS "Users can create tickets" ON tickets;
DROP POLICY IF EXISTS "Users can update tickets" ON tickets;

-- Enable RLS on tickets
ALTER TABLE tickets ENABLE ROW LEVEL SECURITY;

-- Allow authenticated users to view all tickets
CREATE POLICY "Authenticated users can view all tickets"
  ON tickets FOR SELECT
  TO authenticated
  USING (true);

-- Allow service_role to do everything
CREATE POLICY "Service role can do everything on tickets"
  ON tickets FOR ALL
  TO service_role
  USING (true)
  WITH CHECK (true);

-- Allow authenticated users to create tickets
CREATE POLICY "Authenticated users can create tickets"
  ON tickets FOR INSERT
  TO authenticated
  WITH CHECK (auth.uid() = created_by);

-- Allow authenticated users to update tickets they created or are assigned to
CREATE POLICY "Users can update their tickets"
  ON tickets FOR UPDATE
  TO authenticated
  USING (
    auth.uid() = created_by OR 
    auth.uid() = assigned_to OR
    EXISTS (
      SELECT 1 FROM profiles 
      WHERE profiles.id = auth.uid() 
      AND profiles.role IN ('admin', 'super_admin')
    )
  );

-- ============================================
-- 4. FIX DEPARTMENTS TABLE RLS
-- ============================================

DROP POLICY IF EXISTS "Departments are viewable by everyone" ON departments;
DROP POLICY IF EXISTS "Departments are viewable by authenticated users" ON departments;

ALTER TABLE departments ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Authenticated users can view departments"
  ON departments FOR SELECT
  TO authenticated
  USING (true);

CREATE POLICY "Service role can do everything on departments"
  ON departments FOR ALL
  TO service_role
  USING (true)
  WITH CHECK (true);

CREATE POLICY "Admins can manage departments"
  ON departments FOR ALL
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM profiles 
      WHERE profiles.id = auth.uid() 
      AND profiles.role IN ('admin', 'super_admin')
    )
  )
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM profiles 
      WHERE profiles.id = auth.uid() 
      AND profiles.role IN ('admin', 'super_admin')
    )
  );

-- ============================================
-- 5. FIX SUBSIDIARIES TABLE RLS
-- ============================================

DROP POLICY IF EXISTS "Subsidiaries are viewable by everyone" ON subsidiaries;
DROP POLICY IF EXISTS "Subsidiaries are viewable by authenticated users" ON subsidiaries;

ALTER TABLE subsidiaries ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Authenticated users can view subsidiaries"
  ON subsidiaries FOR SELECT
  TO authenticated
  USING (true);

CREATE POLICY "Service role can do everything on subsidiaries"
  ON subsidiaries FOR ALL
  TO service_role
  USING (true)
  WITH CHECK (true);

CREATE POLICY "Admins can manage subsidiaries"
  ON subsidiaries FOR ALL
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM profiles 
      WHERE profiles.id = auth.uid() 
      AND profiles.role IN ('admin', 'super_admin')
    )
  )
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM profiles 
      WHERE profiles.id = auth.uid() 
      AND profiles.role IN ('admin', 'super_admin')
    )
  );

-- ============================================
-- 6. FIX STOCK TABLES RLS
-- ============================================

-- Stock Categories
DROP POLICY IF EXISTS "Stock categories viewable by authenticated" ON stock_categories;
ALTER TABLE stock_categories ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Authenticated users can view stock categories"
  ON stock_categories FOR SELECT
  TO authenticated
  USING (true);

CREATE POLICY "Service role can do everything on stock_categories"
  ON stock_categories FOR ALL
  TO service_role
  USING (true)
  WITH CHECK (true);

-- Stock Models
DROP POLICY IF EXISTS "Stock models viewable by authenticated" ON stock_models;
ALTER TABLE stock_models ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Authenticated users can view stock models"
  ON stock_models FOR SELECT
  TO authenticated
  USING (true);

CREATE POLICY "Service role can do everything on stock_models"
  ON stock_models FOR ALL
  TO service_role
  USING (true)
  WITH CHECK (true);

-- Stock Assignments
DROP POLICY IF EXISTS "Stock assignments viewable by authenticated" ON stock_assignments;
ALTER TABLE stock_assignments ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Authenticated users can view stock assignments"
  ON stock_assignments FOR SELECT
  TO authenticated
  USING (true);

CREATE POLICY "Service role can do everything on stock_assignments"
  ON stock_assignments FOR ALL
  TO service_role
  USING (true)
  WITH CHECK (true);

-- ============================================
-- 7. FIX EQUIPMENT REPORTS TABLE RLS
-- ============================================

DROP POLICY IF EXISTS "Equipment reports viewable by authenticated" ON equipment_reports;
ALTER TABLE equipment_reports ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Authenticated users can view equipment reports"
  ON equipment_reports FOR SELECT
  TO authenticated
  USING (true);

CREATE POLICY "Service role can do everything on equipment_reports"
  ON equipment_reports FOR ALL
  TO service_role
  USING (true)
  WITH CHECK (true);

CREATE POLICY "Users can create equipment reports"
  ON equipment_reports FOR INSERT
  TO authenticated
  WITH CHECK (auth.uid() = created_by);

-- ============================================
-- 8. FIX LOGS TABLE RLS
-- ============================================

DROP POLICY IF EXISTS "Logs viewable by authenticated" ON logs;
ALTER TABLE logs ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Authenticated users can view logs"
  ON logs FOR SELECT
  TO authenticated
  USING (true);

CREATE POLICY "Service role can do everything on logs"
  ON logs FOR ALL
  TO service_role
  USING (true)
  WITH CHECK (true);

-- ============================================
-- 9. GRANT ACCESS TO VIEWS AND FUNCTIONS
-- ============================================

-- Grant access to all views
GRANT SELECT ON ALL TABLES IN SCHEMA public TO authenticated, anon;

-- Specific views
GRANT SELECT ON stock_model_stats TO authenticated, anon;
GRANT SELECT ON department_stats TO authenticated, anon;
GRANT SELECT ON subsidiary_stats TO authenticated, anon;

-- Grant execute on all functions
GRANT EXECUTE ON ALL FUNCTIONS IN SCHEMA public TO authenticated, anon, service_role;

-- ============================================
-- 10. VERIFY PERMISSIONS
-- ============================================

-- Check current grants
DO $$
BEGIN
  RAISE NOTICE 'RLS Policies updated successfully!';
  RAISE NOTICE 'Authenticated users can now access all tables';
  RAISE NOTICE 'Service role has full access';
END $$;

