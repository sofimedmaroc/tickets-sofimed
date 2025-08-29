-- Fix stock_assignments table to change ip_address from INET to TEXT
-- Run this in your Supabase SQL Editor

-- Step 1: Drop all dependent views
DROP VIEW IF EXISTS stock_model_users;
DROP VIEW IF EXISTS user_assignments;

-- Step 2: Change ip_address column from INET to TEXT
ALTER TABLE stock_assignments 
ALTER COLUMN ip_address TYPE TEXT;

-- Step 3: Recreate the stock_model_users view
CREATE OR REPLACE VIEW stock_model_users AS
SELECT 
  sm.id,
  sm.model_number,
  sm.name,
  sm.brand,
  sm.model,
  sm.old_user_id,
  p.id as user_id,
  p.full_name,
  p.email,
  p.department,
  p.subsidiary,
  sa.assignment_number,
  sa.serial_number,
  sa.imei_1,
  sa.imei_2,
  sa.ip_address,
  sa.condition,
  sa.status,
  sa.assigned_date,
  sa.returned_date,
  sa.notes,
  sa.created_at,
  sa.updated_at
FROM stock_models sm
LEFT JOIN stock_assignments sa ON sm.id = sa.stock_model_id
LEFT JOIN profiles p ON sa.user_id = p.id
WHERE sm.old_user_id IS NOT NULL;

-- Step 4: Recreate the user_assignments view
CREATE OR REPLACE VIEW user_assignments AS
SELECT 
  p.id as user_id,
  p.full_name,
  p.email,
  p.department,
  p.subsidiary,
  sa.id as assignment_id,
  sa.assignment_number,
  sa.stock_model_id,
  sm.name as stock_name,
  sm.brand,
  sm.model,
  sa.serial_number,
  sa.imei_1,
  sa.imei_2,
  sa.ip_address,
  sa.condition,
  sa.status,
  sa.assigned_date,
  sa.returned_date,
  sa.notes,
  sa.created_at,
  sa.updated_at
FROM profiles p
LEFT JOIN stock_assignments sa ON p.id = sa.user_id
LEFT JOIN stock_models sm ON sa.stock_model_id = sm.id
WHERE sa.id IS NOT NULL;

-- Step 5: Add comment to document the change
COMMENT ON COLUMN stock_assignments.ip_address IS 'IP address or network configuration (e.g., DHCP, static IP) - changed from INET to TEXT for flexibility';
