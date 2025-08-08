-- ===================================================================
-- SIMPLIFIED STOCK MANAGEMENT SYSTEM - PHONES & COMPUTERS
-- ===================================================================
-- This system allows assigning the same phone/computer model to multiple users
-- ===================================================================

-- ===================================================================
-- 1. STOCK CATEGORIES
-- ===================================================================

-- Categories for stock items (Phones, Computers, etc.)
CREATE TABLE stock_categories (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  name TEXT NOT NULL UNIQUE,
  description TEXT,
  icon TEXT, -- For UI display
  is_active BOOLEAN DEFAULT true,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT TIMEZONE('utc'::text, NOW()) NOT NULL,
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT TIMEZONE('utc'::text, NOW()) NOT NULL
);

-- Insert default categories
INSERT INTO stock_categories (name, description, icon) VALUES
('Phones', 'Mobile phones and smartphones', '📱'),
('Computers', 'Desktop and laptop computers', '💻'),
('Tablets', 'Tablet devices', '📱'),
('Accessories', 'Phone and computer accessories', '🔌');

-- ===================================================================
-- 2. STOCK MODELS (Templates)
-- ===================================================================

-- Stock models/templates (e.g., iPhone 15 Pro, MacBook Pro 16")
CREATE TABLE stock_models (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  model_number TEXT UNIQUE NOT NULL, -- Auto-generated (e.g., MDL-2024-001)
  
  -- Basic Information
  name TEXT NOT NULL,
  description TEXT,
  characteristics TEXT,
  
  -- Categorization
  category_id UUID REFERENCES stock_categories(id) NOT NULL,
  brand TEXT NOT NULL,
  model TEXT NOT NULL,
  
  -- Technical Details
  specifications JSONB DEFAULT '{}'::jsonb, -- Store specs like RAM, Storage, etc.
  
  -- Financial Information
  purchase_price DECIMAL(10,2),
  sell_price DECIMAL(10,2),
  
  -- Status
  is_active BOOLEAN DEFAULT true,
  
  -- Additional Information
  notes TEXT,
  
  -- Timestamps
  created_at TIMESTAMP WITH TIME ZONE DEFAULT TIMEZONE('utc'::text, NOW()) NOT NULL,
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT TIMEZONE('utc'::text, NOW()) NOT NULL
);

-- Indexes for performance
CREATE INDEX idx_stock_models_category_id ON stock_models(category_id);
CREATE INDEX idx_stock_models_brand ON stock_models(brand);
CREATE INDEX idx_stock_models_model ON stock_models(model);
CREATE INDEX idx_stock_models_model_number ON stock_models(model_number);

-- Function to generate model number
CREATE OR REPLACE FUNCTION generate_model_number()
RETURNS TEXT AS $$
DECLARE
  year_part TEXT;
  sequence_num INTEGER;
  model_num TEXT;
BEGIN
  year_part := EXTRACT(YEAR FROM NOW())::TEXT;
  
  -- Get the next sequence number for this year
  SELECT COALESCE(MAX(
    CASE 
      WHEN model_number ~ ('^MDL-' || year_part || '-\d+$')
      THEN CAST(SPLIT_PART(model_number, '-', 3) AS INTEGER)
      ELSE 0
    END
  ), 0) + 1
  INTO sequence_num
  FROM stock_models;
  
  model_num := 'MDL-' || year_part || '-' || LPAD(sequence_num::TEXT, 4, '0');
  
  RETURN model_num;
END;
$$ LANGUAGE plpgsql;

-- Trigger to auto-generate model number
CREATE OR REPLACE FUNCTION set_model_number()
RETURNS TRIGGER AS $$
BEGIN
  IF NEW.model_number IS NULL OR NEW.model_number = '' THEN
    NEW.model_number := generate_model_number();
  END IF;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER trigger_set_model_number
  BEFORE INSERT ON stock_models
  FOR EACH ROW EXECUTE PROCEDURE set_model_number();

-- Update timestamp trigger
CREATE TRIGGER update_stock_models_updated_at
  BEFORE UPDATE ON stock_models
  FOR EACH ROW EXECUTE PROCEDURE update_updated_at_column();

-- ===================================================================
-- 3. STOCK ASSIGNMENTS
-- ===================================================================

-- Track individual item assignments to users
CREATE TABLE stock_assignments (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  assignment_number TEXT UNIQUE NOT NULL, -- Auto-generated (e.g., ASG-2024-001)
  
  -- Assignment Details
  stock_model_id UUID REFERENCES stock_models(id) NOT NULL,
  user_id UUID REFERENCES profiles(id) NOT NULL,
  
  -- Individual Item Details
  serial_number TEXT, -- Individual serial number for this specific item
  imei_1 TEXT, -- For phones
  imei_2 TEXT, -- For dual SIM phones
  ip_address INET, -- For computers
  
  -- Status and Condition
  condition TEXT NOT NULL DEFAULT 'good' CHECK (condition IN ('new', 'excellent', 'good', 'fair', 'poor', 'broken')),
  status TEXT NOT NULL DEFAULT 'assigned' CHECK (status IN ('assigned', 'maintenance', 'returned', 'lost', 'stolen')),
  
  -- Assignment Details
  assigned_date DATE NOT NULL DEFAULT CURRENT_DATE,
  returned_date DATE,
  notes TEXT,
  
  -- Department/Subsidiary (from user profile)
  department TEXT,
  subsidiary TEXT,
  
  -- Timestamps
  created_at TIMESTAMP WITH TIME ZONE DEFAULT TIMEZONE('utc'::text, NOW()) NOT NULL,
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT TIMEZONE('utc'::text, NOW()) NOT NULL
);

-- Indexes for assignments
CREATE INDEX idx_stock_assignments_stock_model_id ON stock_assignments(stock_model_id);
CREATE INDEX idx_stock_assignments_user_id ON stock_assignments(user_id);
CREATE INDEX idx_stock_assignments_status ON stock_assignments(status);
CREATE INDEX idx_stock_assignments_serial_number ON stock_assignments(serial_number);
CREATE INDEX idx_stock_assignments_assignment_number ON stock_assignments(assignment_number);

-- Function to generate assignment number
CREATE OR REPLACE FUNCTION generate_assignment_number()
RETURNS TEXT AS $$
DECLARE
  year_part TEXT;
  sequence_num INTEGER;
  assignment_num TEXT;
BEGIN
  year_part := EXTRACT(YEAR FROM NOW())::TEXT;
  
  -- Get the next sequence number for this year
  SELECT COALESCE(MAX(
    CASE 
      WHEN assignment_number ~ ('^ASG-' || year_part || '-\d+$')
      THEN CAST(SPLIT_PART(assignment_number, '-', 3) AS INTEGER)
      ELSE 0
    END
  ), 0) + 1
  INTO sequence_num
  FROM stock_assignments;
  
  assignment_num := 'ASG-' || year_part || '-' || LPAD(sequence_num::TEXT, 4, '0');
  
  RETURN assignment_num;
END;
$$ LANGUAGE plpgsql;

-- Trigger to auto-generate assignment number
CREATE OR REPLACE FUNCTION set_assignment_number()
RETURNS TRIGGER AS $$
BEGIN
  IF NEW.assignment_number IS NULL OR NEW.assignment_number = '' THEN
    NEW.assignment_number := generate_assignment_number();
  END IF;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER trigger_set_assignment_number
  BEFORE INSERT ON stock_assignments
  FOR EACH ROW EXECUTE PROCEDURE set_assignment_number();

-- Update timestamp trigger
CREATE TRIGGER update_stock_assignments_updated_at
  BEFORE UPDATE ON stock_assignments
  FOR EACH ROW EXECUTE PROCEDURE update_updated_at_column();

-- ===================================================================
-- 4. AUDIT LOGGING
-- ===================================================================

-- Function to log stock model changes
CREATE OR REPLACE FUNCTION log_stock_model_changes()
RETURNS TRIGGER AS $$
DECLARE
  action_type TEXT;
BEGIN
  -- Determine action type
  IF TG_OP = 'INSERT' THEN
    action_type := 'stock_model_created';
  ELSIF TG_OP = 'UPDATE' THEN
    action_type := 'stock_model_updated';
  ELSIF TG_OP = 'DELETE' THEN
    action_type := 'stock_model_deleted';
  END IF;

  -- Insert log entry
  INSERT INTO logs (
    action,
    entity_type,
    entity_id,
    old_values,
    new_values,
    description,
    category
  ) VALUES (
    action_type,
    'stock_model',
    COALESCE(NEW.id, OLD.id),
    CASE WHEN TG_OP = 'UPDATE' THEN to_jsonb(OLD) ELSE NULL END,
    CASE WHEN TG_OP != 'DELETE' THEN to_jsonb(NEW) ELSE NULL END,
    CASE 
      WHEN TG_OP = 'INSERT' THEN 'Stock model created: ' || NEW.name
      WHEN TG_OP = 'UPDATE' THEN 'Stock model updated: ' || NEW.name
      WHEN TG_OP = 'DELETE' THEN 'Stock model deleted: ' || OLD.name
    END,
    'stock'
  );

  RETURN COALESCE(NEW, OLD);
END;
$$ LANGUAGE plpgsql;

-- Trigger for stock model audit logging
CREATE TRIGGER trigger_log_stock_model_changes
  AFTER INSERT OR UPDATE OR DELETE ON stock_models
  FOR EACH ROW EXECUTE PROCEDURE log_stock_model_changes();

-- Function to log stock assignment changes
CREATE OR REPLACE FUNCTION log_stock_assignment_changes()
RETURNS TRIGGER AS $$
DECLARE
  action_type TEXT;
BEGIN
  -- Determine action type
  IF TG_OP = 'INSERT' THEN
    action_type := 'stock_assignment_created';
  ELSIF TG_OP = 'UPDATE' THEN
    action_type := 'stock_assignment_updated';
  ELSIF TG_OP = 'DELETE' THEN
    action_type := 'stock_assignment_deleted';
  END IF;

  -- Insert log entry
  INSERT INTO logs (
    action,
    entity_type,
    entity_id,
    old_values,
    new_values,
    description,
    category
  ) VALUES (
    action_type,
    'stock_assignment',
    COALESCE(NEW.id, OLD.id),
    CASE WHEN TG_OP = 'UPDATE' THEN to_jsonb(OLD) ELSE NULL END,
    CASE WHEN TG_OP != 'DELETE' THEN to_jsonb(NEW) ELSE NULL END,
    CASE 
      WHEN TG_OP = 'INSERT' THEN 'Stock assignment created'
      WHEN TG_OP = 'UPDATE' THEN 'Stock assignment updated'
      WHEN TG_OP = 'DELETE' THEN 'Stock assignment deleted'
    END,
    'stock'
  );

  RETURN COALESCE(NEW, OLD);
END;
$$ LANGUAGE plpgsql;

-- Trigger for stock assignment audit logging
CREATE TRIGGER trigger_log_stock_assignment_changes
  AFTER INSERT OR UPDATE OR DELETE ON stock_assignments
  FOR EACH ROW EXECUTE PROCEDURE log_stock_assignment_changes();

-- ===================================================================
-- 5. STATISTICS VIEWS
-- ===================================================================

-- View for stock model statistics with user counts
CREATE OR REPLACE VIEW stock_model_stats AS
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
  
  -- Assignment counts
  COUNT(sa.id) as total_assignments,
  COUNT(CASE WHEN sa.status = 'assigned' THEN 1 END) as active_assignments,
  COUNT(CASE WHEN sa.status = 'maintenance' THEN 1 END) as maintenance_count,
  COUNT(CASE WHEN sa.status = 'returned' THEN 1 END) as returned_count,
  COUNT(CASE WHEN sa.status = 'lost' THEN 1 END) as lost_count,
  COUNT(CASE WHEN sa.status = 'stolen' THEN 1 END) as stolen_count,
  
  -- Condition counts
  COUNT(CASE WHEN sa.condition = 'new' THEN 1 END) as new_count,
  COUNT(CASE WHEN sa.condition = 'excellent' THEN 1 END) as excellent_count,
  COUNT(CASE WHEN sa.condition = 'good' THEN 1 END) as good_count,
  COUNT(CASE WHEN sa.condition = 'fair' THEN 1 END) as fair_count,
  COUNT(CASE WHEN sa.condition = 'poor' THEN 1 END) as poor_count,
  COUNT(CASE WHEN sa.condition = 'broken' THEN 1 END) as broken_count,
  
  -- Total value
  (sm.sell_price * COUNT(sa.id)) as total_value,
  
  sm.created_at,
  sm.updated_at

FROM stock_models sm
LEFT JOIN stock_categories sc ON sm.category_id = sc.id
LEFT JOIN stock_assignments sa ON sm.id = sa.stock_model_id
WHERE sm.is_active = true
GROUP BY sm.id, sm.model_number, sm.name, sm.description, sm.brand, sm.model, 
         sm.purchase_price, sm.sell_price, sc.name, sc.icon, sm.created_at, sm.updated_at
ORDER BY active_assignments DESC, sm.name;

-- View for users assigned to specific stock models
CREATE OR REPLACE VIEW stock_model_users AS
SELECT 
  sm.id as stock_model_id,
  sm.model_number,
  sm.name as model_name,
  sm.brand,
  sm.model,
  sc.name as category_name,
  
  sa.id as assignment_id,
  sa.assignment_number,
  sa.serial_number,
  sa.imei_1,
  sa.imei_2,
  sa.ip_address,
  sa.condition,
  sa.status,
  sa.assigned_date,
  sa.returned_date,
  sa.notes as assignment_notes,
  
  p.id as user_id,
  p.full_name as user_name,
  p.email as user_email,
  p.avatar_url as user_avatar,
  p.role as user_role,
  p.department,
  p.subsidiary,
  
  sa.created_at as assignment_created_at

FROM stock_models sm
JOIN stock_categories sc ON sm.category_id = sc.id
JOIN stock_assignments sa ON sm.id = sa.stock_model_id
JOIN profiles p ON sa.user_id = p.id
WHERE sm.is_active = true
ORDER BY sm.name, p.full_name;

-- View for user's assigned items
CREATE OR REPLACE VIEW user_assignments AS
SELECT 
  p.id as user_id,
  p.full_name as user_name,
  p.email as user_email,
  p.role as user_role,
  p.department,
  p.subsidiary,
  
  sa.id as assignment_id,
  sa.assignment_number,
  sa.serial_number,
  sa.imei_1,
  sa.imei_2,
  sa.ip_address,
  sa.condition,
  sa.status,
  sa.assigned_date,
  sa.returned_date,
  sa.notes as assignment_notes,
  
  sm.id as stock_model_id,
  sm.model_number,
  sm.name as model_name,
  sm.brand,
  sm.model,
  sm.description as model_description,
  sm.purchase_price,
  sm.sell_price,
  
  sc.name as category_name,
  sc.icon as category_icon,
  
  sa.created_at as assignment_created_at

FROM profiles p
JOIN stock_assignments sa ON p.id = sa.user_id
JOIN stock_models sm ON sa.stock_model_id = sm.id
JOIN stock_categories sc ON sm.category_id = sc.id
WHERE sm.is_active = true
ORDER BY p.full_name, sa.assigned_date DESC;

-- ===================================================================
-- 6. HELPER FUNCTIONS
-- ===================================================================

-- Function to get users assigned to a specific stock model
CREATE OR REPLACE FUNCTION get_users_for_stock_model(p_stock_model_id UUID)
RETURNS TABLE (
  user_id UUID,
  user_name TEXT,
  user_email TEXT,
  user_role TEXT,
  department TEXT,
  subsidiary TEXT,
  assignment_id UUID,
  assignment_number TEXT,
  serial_number TEXT,
  condition TEXT,
  status TEXT,
  assigned_date DATE
) AS $$
BEGIN
  RETURN QUERY
  SELECT 
    p.id as user_id,
    p.full_name as user_name,
    p.email as user_email,
    p.role as user_role,
    p.department,
    p.subsidiary,
    sa.id as assignment_id,
    sa.assignment_number,
    sa.serial_number,
    sa.condition,
    sa.status,
    sa.assigned_date
  FROM stock_assignments sa
  JOIN profiles p ON sa.user_id = p.id
  WHERE sa.stock_model_id = p_stock_model_id
  ORDER BY p.full_name;
END;
$$ LANGUAGE plpgsql;

-- Function to get stock models assigned to a specific user
CREATE OR REPLACE FUNCTION get_stock_models_for_user(p_user_id UUID)
RETURNS TABLE (
  stock_model_id UUID,
  model_name TEXT,
  brand TEXT,
  model TEXT,
  category_name TEXT,
  assignment_id UUID,
  serial_number TEXT,
  condition TEXT,
  status TEXT,
  assigned_date DATE
) AS $$
BEGIN
  RETURN QUERY
  SELECT 
    sm.id as stock_model_id,
    sm.name as model_name,
    sm.brand,
    sm.model,
    sc.name as category_name,
    sa.id as assignment_id,
    sa.serial_number,
    sa.condition,
    sa.status,
    sa.assigned_date
  FROM stock_assignments sa
  JOIN stock_models sm ON sa.stock_model_id = sm.id
  JOIN stock_categories sc ON sm.category_id = sc.id
  WHERE sa.user_id = p_user_id AND sm.is_active = true
  ORDER BY sa.assigned_date DESC;
END;
$$ LANGUAGE plpgsql;

-- ===================================================================
-- 7. SAMPLE DATA (Optional)
-- ===================================================================

-- Uncomment the following section if you want sample data for testing

-- /*
-- -- Sample stock models
-- INSERT INTO stock_models (name, description, category_id, brand, model, purchase_price, sell_price) VALUES
-- ('iPhone 15 Pro', 'Latest iPhone with advanced features', (SELECT id FROM stock_categories WHERE name = 'Phones'), 'Apple', 'iPhone 15 Pro', 999.00, 899.00),
-- ('MacBook Pro 16"', 'Professional development laptop', (SELECT id FROM stock_categories WHERE name = 'Computers'), 'Apple', 'MacBook Pro 16" M3', 2499.00, 2249.00),
-- ('Samsung Galaxy S24', 'Android flagship smartphone', (SELECT id FROM stock_categories WHERE name = 'Phones'), 'Samsung', 'Galaxy S24', 799.00, 699.00),
-- ('Dell XPS 15', 'Windows development laptop', (SELECT id FROM stock_categories WHERE name = 'Computers'), 'Dell', 'XPS 15', 1899.00, 1699.00);

-- -- Sample assignments (uncomment after creating some profiles)
-- -- INSERT INTO stock_assignments (stock_model_id, user_id, serial_number, condition, status, department, subsidiary) 
-- -- SELECT 
-- --   sm.id,
-- --   p.id,
-- --   'SN-' || sm.brand || '-' || sm.model || '-001',
-- --   'good',
-- --   'assigned',
-- --   p.department,
-- --   p.subsidiary
-- -- FROM stock_models sm, profiles p 
-- -- WHERE sm.name = 'iPhone 15 Pro' AND p.email = 'user@company.com'
-- -- LIMIT 1;
-- */

-- ===================================================================
-- SCHEMA DEPLOYMENT COMPLETE
-- ===================================================================

-- Run these queries to verify the deployment:
-- SELECT COUNT(*) as category_count FROM stock_categories;
-- SELECT COUNT(*) as model_count FROM stock_models;
-- SELECT COUNT(*) as assignment_count FROM stock_assignments;
-- SELECT * FROM stock_model_stats LIMIT 5;
-- SELECT * FROM stock_model_users LIMIT 5;
-- SELECT * FROM user_assignments LIMIT 5; 