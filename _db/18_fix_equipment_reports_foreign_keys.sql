-- Fix foreign key references in equipment_reports table
-- The table references 'users' but should reference 'profiles'

-- Drop existing foreign key constraints
ALTER TABLE equipment_reports 
DROP CONSTRAINT IF EXISTS equipment_reports_user_id_fkey;

ALTER TABLE equipment_reports 
DROP CONSTRAINT IF EXISTS equipment_reports_created_by_fkey;

ALTER TABLE equipment_reports 
DROP CONSTRAINT IF EXISTS equipment_reports_updated_by_fkey;

ALTER TABLE equipment_report_status_history 
DROP CONSTRAINT IF EXISTS equipment_report_status_history_changed_by_fkey;

ALTER TABLE equipment_report_attachments 
DROP CONSTRAINT IF EXISTS equipment_report_attachments_uploaded_by_fkey;

-- Add correct foreign key constraints
ALTER TABLE equipment_reports 
ADD CONSTRAINT equipment_reports_user_id_fkey 
FOREIGN KEY (user_id) REFERENCES profiles(id) ON DELETE SET NULL;

ALTER TABLE equipment_reports 
ADD CONSTRAINT equipment_reports_created_by_fkey 
FOREIGN KEY (created_by) REFERENCES profiles(id) ON DELETE SET NULL;

ALTER TABLE equipment_reports 
ADD CONSTRAINT equipment_reports_updated_by_fkey 
FOREIGN KEY (updated_by) REFERENCES profiles(id) ON DELETE SET NULL;

ALTER TABLE equipment_report_status_history 
ADD CONSTRAINT equipment_report_status_history_changed_by_fkey 
FOREIGN KEY (changed_by) REFERENCES profiles(id) ON DELETE SET NULL;

ALTER TABLE equipment_report_attachments 
ADD CONSTRAINT equipment_report_attachments_uploaded_by_fkey 
FOREIGN KEY (uploaded_by) REFERENCES profiles(id) ON DELETE SET NULL;
