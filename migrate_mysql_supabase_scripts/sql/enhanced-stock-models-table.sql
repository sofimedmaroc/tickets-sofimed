-- Enhanced stock_models table with old_id tracking for migration
-- Run this in your Supabase SQL Editor

-- Drop existing table if it exists (WARNING: This will delete existing data)
-- DROP TABLE IF EXISTS stock_models CASCADE;

-- Create enhanced stock_models table
CREATE TABLE stock_models (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  model_number TEXT UNIQUE NOT NULL, -- Auto-generated (e.g., MDL-2024-001)
  
  -- Migration tracking
  old_id INTEGER, -- Original MySQL ID for reference
  old_user_id INTEGER, -- Original MySQL user_id for reference
  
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

-- Add indexes for performance
CREATE INDEX idx_stock_models_name ON stock_models(name);
CREATE INDEX idx_stock_models_category_id ON stock_models(category_id);
CREATE INDEX idx_stock_models_old_id ON stock_models(old_id);
CREATE INDEX idx_stock_models_old_user_id ON stock_models(old_user_id);
CREATE INDEX idx_stock_models_brand ON stock_models(brand);
CREATE INDEX idx_stock_models_model ON stock_models(model);

-- Enable Row Level Security (RLS)
ALTER TABLE stock_models ENABLE ROW LEVEL SECURITY;

-- Create RLS policies
CREATE POLICY "Allow authenticated users to read stock_models" ON stock_models
  FOR SELECT USING (auth.role() = 'authenticated');

CREATE POLICY "Allow service role to manage stock_models" ON stock_models
  FOR ALL USING (auth.role() = 'service_role');

-- Grant permissions
GRANT ALL ON stock_models TO authenticated;
GRANT ALL ON stock_models TO service_role;

-- Add trigger for updated_at
CREATE TRIGGER update_stock_models_updated_at
  BEFORE UPDATE ON stock_models
  FOR EACH ROW EXECUTE PROCEDURE update_updated_at_column();

-- Create function to generate model numbers
CREATE OR REPLACE FUNCTION generate_stock_model_number()
RETURNS TRIGGER AS $$
DECLARE
  year_part TEXT;
  sequence_num INTEGER;
  new_model_number TEXT;
BEGIN
  -- Get current year
  year_part := EXTRACT(YEAR FROM NOW())::TEXT;
  
  -- Get next sequence number for this year
  SELECT COALESCE(MAX(CAST(SUBSTRING(model_number FROM 9) AS INTEGER)), 0) + 1
  INTO sequence_num
  FROM stock_models
  WHERE model_number LIKE 'MDL-' || year_part || '-%';
  
  -- Generate new model number
  new_model_number := 'MDL-' || year_part || '-' || LPAD(sequence_num::TEXT, 3, '0');
  
  -- Set the model number
  NEW.model_number := new_model_number;
  
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- Create trigger to auto-generate model numbers
CREATE TRIGGER generate_stock_model_number_trigger
  BEFORE INSERT ON stock_models
  FOR EACH ROW
  WHEN (NEW.model_number IS NULL OR NEW.model_number = '')
  EXECUTE FUNCTION generate_stock_model_number();
