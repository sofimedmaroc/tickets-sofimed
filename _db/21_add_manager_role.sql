-- Add 'manager' role to profiles table
-- The manager role: can create tickets (own tickets only), view full dashboard read-only,
-- view stock read-only, view users/departments/subsidiaries read-only.
-- Cannot modify, assign, or delete anything.

-- ============================================================
-- STEP 1 & 2: Run immediately in Supabase SQL editor
-- ============================================================

-- Step 1: Drop the existing CHECK constraint on the role column
ALTER TABLE profiles DROP CONSTRAINT IF EXISTS profiles_role_check;

-- Step 2: Add the new CHECK constraint that includes 'manager'
ALTER TABLE profiles
  ADD CONSTRAINT profiles_role_check
  CHECK (role IN ('user', 'agent', 'admin', 'manager'));

-- ============================================================
-- STEP 3: Run AFTER creating the user in Supabase Auth
-- Go to: Supabase Dashboard → Authentication → Users → Add user
-- Email: e.bouasria@sofimedmaroc.com
-- Then run this query:
-- ============================================================

UPDATE profiles
SET role = 'manager',
    job_title = 'Directeur Général'
WHERE email = 'e.bouasria@sofimedmaroc.com';
