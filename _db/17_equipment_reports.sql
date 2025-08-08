-- Equipment Reports Table
CREATE TABLE IF NOT EXISTS equipment_reports (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  
  -- Report Metadata
  report_number VARCHAR(50) UNIQUE NOT NULL,
  report_date TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  report_status VARCHAR(20) DEFAULT 'draft' CHECK (report_status IN ('draft', 'submitted', 'approved', 'rejected')),
  
  -- User Information (from selected user)
  user_id UUID REFERENCES users(id) ON DELETE SET NULL,
  user_name VARCHAR(255),
  user_department VARCHAR(255),
  user_role VARCHAR(255),
  user_email VARCHAR(255),
  user_subsidiary VARCHAR(255),
  
  -- Equipment Information (from selected assignment)
  assignment_id UUID REFERENCES stock_assignments(id) ON DELETE SET NULL,
  equipment_name VARCHAR(255),
  equipment_serial VARCHAR(255),
  equipment_model VARCHAR(255),
  assignment_date DATE,
  
  -- Problem Details
  screen_problem TEXT,
  keyboard_problem TEXT,
  mouse_problem TEXT,
  loss_problem TEXT,
  theft_problem TEXT,
  motherboard_problem TEXT,
  other_problem TEXT,
  
  -- Additional Information
  comments TEXT,
  report_current_date DATE,
  
  -- File Information
  pdf_file_path VARCHAR(500),
  pdf_file_name VARCHAR(255),
  
  -- Audit Fields
  created_by UUID REFERENCES users(id) ON DELETE SET NULL,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  updated_by UUID REFERENCES users(id) ON DELETE SET NULL
);

-- Report Status History Table
CREATE TABLE IF NOT EXISTS equipment_report_status_history (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  report_id UUID REFERENCES equipment_reports(id) ON DELETE CASCADE,
  status VARCHAR(20) NOT NULL CHECK (status IN ('draft', 'submitted', 'approved', 'rejected')),
  changed_by UUID REFERENCES users(id) ON DELETE SET NULL,
  changed_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  notes TEXT
);

-- Report Attachments Table
CREATE TABLE IF NOT EXISTS equipment_report_attachments (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  report_id UUID REFERENCES equipment_reports(id) ON DELETE CASCADE,
  file_name VARCHAR(255) NOT NULL,
  file_path VARCHAR(500) NOT NULL,
  file_type VARCHAR(100),
  file_size INTEGER,
  uploaded_by UUID REFERENCES users(id) ON DELETE SET NULL,
  uploaded_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Indexes for better performance
CREATE INDEX IF NOT EXISTS idx_equipment_reports_user_id ON equipment_reports(user_id);
CREATE INDEX IF NOT EXISTS idx_equipment_reports_assignment_id ON equipment_reports(assignment_id);
CREATE INDEX IF NOT EXISTS idx_equipment_reports_report_date ON equipment_reports(report_date);
CREATE INDEX IF NOT EXISTS idx_equipment_reports_status ON equipment_reports(report_status);
CREATE INDEX IF NOT EXISTS idx_equipment_reports_subsidiary ON equipment_reports(user_subsidiary);
CREATE INDEX IF NOT EXISTS idx_equipment_reports_created_by ON equipment_reports(created_by);

CREATE INDEX IF NOT EXISTS idx_report_status_history_report_id ON equipment_report_status_history(report_id);
CREATE INDEX IF NOT EXISTS idx_report_status_history_changed_at ON equipment_report_status_history(changed_at);

CREATE INDEX IF NOT EXISTS idx_report_attachments_report_id ON equipment_report_attachments(report_id);
CREATE INDEX IF NOT EXISTS idx_report_attachments_uploaded_at ON equipment_report_attachments(uploaded_at);

-- Trigger to update updated_at timestamp
CREATE OR REPLACE FUNCTION update_equipment_reports_updated_at()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = NOW();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER trigger_update_equipment_reports_updated_at
  BEFORE UPDATE ON equipment_reports
  FOR EACH ROW
  EXECUTE FUNCTION update_equipment_reports_updated_at();

-- Insert sample data (optional)
INSERT INTO equipment_reports (
  report_number,
  report_status,
  user_name,
  user_department,
  user_role,
  user_email,
  user_subsidiary,
  equipment_name,
  equipment_serial,
  equipment_model,
  assignment_date,
  screen_problem,
  keyboard_problem,
  comments,
  report_current_date
) VALUES 
(
  'ER-20250107-001',
  'submitted',
  'John Doe',
  'IT Department',
  'Software Engineer',
  'john.doe@company.com',
  'sofimed',
  'MacBook Pro 16" M3',
  'SN-MBP-2024-001',
  'MacBook Pro 16" M3',
  '2024-01-01',
  'Screen has dead pixels in the top right corner',
  'Some keys are sticky',
  'Equipment needs maintenance',
  '2025-01-07'
),
(
  'ER-20250107-002',
  'approved',
  'Jane Smith',
  'Marketing',
  'Marketing Manager',
  'jane.smith@company.com',
  'petronaco',
  'iPhone 15 Pro',
  'SN-IPH-2024-002',
  'iPhone 15 Pro',
  '2024-01-02',
  'Screen cracked after accidental drop',
  NULL,
  'Device damaged, needs replacement',
  '2025-01-07'
);
