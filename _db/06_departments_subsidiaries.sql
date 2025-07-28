-- =============================================
-- DEPARTMENTS AND SUBSIDIARIES TABLES
-- =============================================

-- Departments table
CREATE TABLE departments (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  name TEXT UNIQUE NOT NULL,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT TIMEZONE('utc'::text, NOW()) NOT NULL,
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT TIMEZONE('utc'::text, NOW()) NOT NULL
);

-- Subsidiaries table  
CREATE TABLE subsidiaries (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  name TEXT UNIQUE NOT NULL,
  image TEXT, -- URL or path to subsidiary logo/image
  created_at TIMESTAMP WITH TIME ZONE DEFAULT TIMEZONE('utc'::text, NOW()) NOT NULL,
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT TIMEZONE('utc'::text, NOW()) NOT NULL
);

-- Add indexes for performance
CREATE INDEX idx_departments_name ON departments(name);
CREATE INDEX idx_subsidiaries_name ON subsidiaries(name);

-- Insert default departments
INSERT INTO departments (name) VALUES 
  ('IT'),
  ('HR'),
  ('Finance'),
  ('Marketing'),
  ('Sales'),
  ('Operations'),
  ('Customer Support'),
  ('Legal'),
  ('Administration');

-- Insert default subsidiaries  
INSERT INTO subsidiaries (name, image) VALUES 
  ('Headquarters', null),
  ('Branch A', null),
  ('Branch B', null),
  ('Remote Office', null),
  ('Regional Center', null);

-- Add triggers for updated_at
CREATE TRIGGER update_departments_updated_at
  BEFORE UPDATE ON departments
  FOR EACH ROW EXECUTE PROCEDURE update_updated_at_column();

CREATE TRIGGER update_subsidiaries_updated_at
  BEFORE UPDATE ON subsidiaries
  FOR EACH ROW EXECUTE PROCEDURE update_updated_at_column();

-- Optional: Add foreign key constraints to profiles table
-- (Uncomment if you want to enforce referential integrity)
/*
ALTER TABLE profiles 
  ADD CONSTRAINT fk_profiles_department 
  FOREIGN KEY (department) REFERENCES departments(name),
  ADD CONSTRAINT fk_profiles_subsidiary 
  FOREIGN KEY (subsidiary) REFERENCES subsidiaries(name);
*/

-- Create views for easy querying
CREATE VIEW department_stats AS
SELECT 
  d.id,
  d.name,
  COUNT(p.id) as user_count,
  COUNT(CASE WHEN p.is_active = true THEN 1 END) as active_users,
  d.created_at,
  d.updated_at
FROM departments d
LEFT JOIN profiles p ON d.name = p.department
GROUP BY d.id, d.name, d.created_at, d.updated_at;

CREATE VIEW subsidiary_stats AS
SELECT 
  s.id,
  s.name,
  s.image,
  COUNT(p.id) as user_count,
  COUNT(CASE WHEN p.is_active = true THEN 1 END) as active_users,
  s.created_at,
  s.updated_at
FROM subsidiaries s
LEFT JOIN profiles p ON s.name = p.subsidiary
GROUP BY s.id, s.name, s.image, s.created_at, s.updated_at; 