-- Add archived status to stock assignments
-- This migration adds support for archived stock with full historical tracking

-- ===================================================================
-- 1. UPDATE STOCK ASSIGNMENTS TABLE
-- ===================================================================

-- Add archived status to the status constraint
ALTER TABLE stock_assignments 
DROP CONSTRAINT IF EXISTS stock_assignments_status_check;

ALTER TABLE stock_assignments 
ADD CONSTRAINT stock_assignments_status_check 
CHECK (status IN ('assigned', 'maintenance', 'returned', 'lost', 'stolen', 'archived'));

-- Add archive tracking fields
ALTER TABLE stock_assignments 
ADD COLUMN IF NOT EXISTS archived_date DATE,
ADD COLUMN IF NOT EXISTS archived_by UUID REFERENCES profiles(id) ON DELETE SET NULL,
ADD COLUMN IF NOT EXISTS last_user_id UUID REFERENCES profiles(id) ON DELETE SET NULL,
ADD COLUMN IF NOT EXISTS archive_reason TEXT;

-- Add indexes for archive fields
CREATE INDEX IF NOT EXISTS idx_stock_assignments_archived_date ON stock_assignments(archived_date);
CREATE INDEX IF NOT EXISTS idx_stock_assignments_archived_by ON stock_assignments(archived_by);
CREATE INDEX IF NOT EXISTS idx_stock_assignments_last_user_id ON stock_assignments(last_user_id);

-- ===================================================================
-- 2. UPDATE TRIGGERS AND FUNCTIONS
-- ===================================================================

-- Function to automatically set archive fields when status changes to 'archived'
CREATE OR REPLACE FUNCTION handle_archive_status()
RETURNS TRIGGER AS $$
BEGIN
  -- If status is being changed to 'archived', set archive fields
  IF NEW.status = 'archived' AND (OLD.status IS NULL OR OLD.status != 'archived') THEN
    NEW.archived_date = CURRENT_DATE;
    NEW.archived_by = NEW.user_id; -- Current user becomes the archiver
    NEW.last_user_id = OLD.user_id; -- Previous user becomes the last user
  END IF;
  
  -- If status is being changed from 'archived' to something else, clear archive fields
  IF OLD.status = 'archived' AND NEW.status != 'archived' THEN
    NEW.archived_date = NULL;
    NEW.archived_by = NULL;
    NEW.last_user_id = NULL;
    NEW.archive_reason = NULL;
  END IF;
  
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- Create trigger for archive status handling
DROP TRIGGER IF EXISTS trigger_handle_archive_status ON stock_assignments;
CREATE TRIGGER trigger_handle_archive_status
  BEFORE UPDATE ON stock_assignments
  FOR EACH ROW
  EXECUTE FUNCTION handle_archive_status();

-- ===================================================================
-- 3. UPDATE VIEWS FOR ARCHIVE SUPPORT
-- ===================================================================

-- Drop and recreate stock_model_stats view to include archived assignments
DROP VIEW IF EXISTS stock_model_stats CASCADE;

CREATE VIEW stock_model_stats AS
SELECT 
  sm.id,
  sm.model_number,
  sm.name,
  sm.description,
  sm.brand,
  sm.model,
  sm.purchase_price,
  sm.sell_price,
  sc.name as category_name,
  sc.icon as category_icon,
  
  -- Count statistics
  COUNT(sa.id) as total_assignments,
  COUNT(CASE WHEN sa.status = 'assigned' THEN 1 END) as active_assignments,
  COUNT(CASE WHEN sa.status = 'maintenance' THEN 1 END) as maintenance_assignments,
  COUNT(CASE WHEN sa.status = 'returned' THEN 1 END) as returned_assignments,
  COUNT(CASE WHEN sa.status = 'lost' THEN 1 END) as lost_assignments,
  COUNT(CASE WHEN sa.status = 'stolen' THEN 1 END) as stolen_assignments,
  COUNT(CASE WHEN sa.status = 'archived' THEN 1 END) as archived_assignments,
  
  -- Value calculations
  COALESCE(SUM(CASE WHEN sa.status = 'assigned' THEN sm.purchase_price END), 0) as total_value,
  COALESCE(SUM(CASE WHEN sa.status = 'assigned' THEN sm.sell_price END), 0) as total_sell_value,
  
  sm.created_at,
  sm.updated_at

FROM stock_models sm
LEFT JOIN stock_categories sc ON sm.category_id = sc.id
LEFT JOIN stock_assignments sa ON sm.id = sa.stock_model_id
WHERE sm.is_active = true
GROUP BY sm.id, sm.model_number, sm.name, sm.description, sm.brand, sm.model, 
         sm.purchase_price, sm.sell_price, sc.name, sc.icon, sm.created_at, sm.updated_at
ORDER BY active_assignments DESC, sm.name;

-- ===================================================================
-- 4. UTILITY FUNCTIONS
-- ===================================================================

-- Function to archive an assignment with reason
CREATE OR REPLACE FUNCTION archive_stock_assignment(
  p_assignment_id UUID,
  p_archive_reason TEXT DEFAULT NULL,
  p_archived_by UUID DEFAULT NULL
)
RETURNS BOOLEAN AS $$
DECLARE
  current_user_id UUID;
BEGIN
  -- Get current user if not provided
  current_user_id := COALESCE(p_archived_by, auth.uid());
  
  -- Update the assignment to archived status
  UPDATE stock_assignments 
  SET 
    status = 'archived',
    archived_date = CURRENT_DATE,
    archived_by = current_user_id,
    last_user_id = user_id, -- Store the last user before archiving
    archive_reason = p_archive_reason,
    updated_at = NOW()
  WHERE id = p_assignment_id;
  
  RETURN FOUND;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Function to unarchive an assignment
CREATE OR REPLACE FUNCTION unarchive_stock_assignment(
  p_assignment_id UUID,
  p_new_user_id UUID DEFAULT NULL
)
RETURNS BOOLEAN AS $$
BEGIN
  -- Update the assignment from archived status
  UPDATE stock_assignments 
  SET 
    status = CASE 
      WHEN p_new_user_id IS NOT NULL THEN 'assigned'
      ELSE 'returned'
    END,
    user_id = COALESCE(p_new_user_id, user_id),
    assigned_date = CASE 
      WHEN p_new_user_id IS NOT NULL THEN CURRENT_DATE
      ELSE assigned_date
    END,
    archived_date = NULL,
    archived_by = NULL,
    last_user_id = NULL,
    archive_reason = NULL,
    updated_at = NOW()
  WHERE id = p_assignment_id AND status = 'archived';
  
  RETURN FOUND;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Function to get archived assignments with full details
CREATE OR REPLACE FUNCTION get_archived_assignments()
RETURNS TABLE (
  assignment_id UUID,
  assignment_number TEXT,
  equipment_name TEXT,
  equipment_brand TEXT,
  equipment_model TEXT,
  serial_number TEXT,
  purchase_date DATE,
  assignment_date DATE,
  archived_date DATE,
  current_user_name TEXT,
  current_user_email TEXT,
  last_user_name TEXT,
  last_user_email TEXT,
  archive_reason TEXT,
  archived_by_name TEXT
) AS $$
BEGIN
  RETURN QUERY
  SELECT 
    sa.id as assignment_id,
    sa.assignment_number,
    sm.name as equipment_name,
    sm.brand as equipment_brand,
    sm.model as equipment_model,
    sa.serial_number,
    (sm.specifications->>'purchase_date')::DATE as purchase_date,
    sa.assigned_date,
    sa.archived_date,
    p_current.full_name as current_user_name,
    p_current.email as current_user_email,
    p_last.full_name as last_user_name,
    p_last.email as last_user_email,
    sa.archive_reason,
    p_archived.full_name as archived_by_name
  FROM stock_assignments sa
  JOIN stock_models sm ON sa.stock_model_id = sm.id
  LEFT JOIN profiles p_current ON sa.user_id = p_current.id
  LEFT JOIN profiles p_last ON sa.last_user_id = p_last.id
  LEFT JOIN profiles p_archived ON sa.archived_by = p_archived.id
  WHERE sa.status = 'archived'
  ORDER BY sa.archived_date DESC;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- ===================================================================
-- 5. COMMENTS AND DOCUMENTATION
-- ===================================================================

COMMENT ON COLUMN stock_assignments.archived_date IS 'Date when the assignment was archived';
COMMENT ON COLUMN stock_assignments.archived_by IS 'User who archived the assignment';
COMMENT ON COLUMN stock_assignments.last_user_id IS 'Last user who had this assignment before archiving';
COMMENT ON COLUMN stock_assignments.archive_reason IS 'Reason for archiving the assignment';

COMMENT ON FUNCTION archive_stock_assignment IS 'Archives a stock assignment with optional reason and archiver';
COMMENT ON FUNCTION unarchive_stock_assignment IS 'Unarchives a stock assignment, optionally assigning to a new user';
COMMENT ON FUNCTION get_archived_assignments IS 'Returns all archived assignments with full historical details';
