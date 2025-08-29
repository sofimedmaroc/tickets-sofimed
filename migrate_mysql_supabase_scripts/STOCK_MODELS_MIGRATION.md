# Stock Models Migration Guide

This guide will help you migrate the `stocks` table from your MySQL database to the `stock_models` table in Supabase.

## Data Mapping

### MySQL Structure (`stocks`)
```sql
id (INT) - Primary key
name_composant (VARCHAR) - Component name
date_achat (DATE) - Purchase date
created_at (TIMESTAMP)
updated_at (TIMESTAMP)
user_id (INT) - User assignment
id_societe (INT) - Subsidiary ID
caractere (TEXT) - Characteristics
modele (VARCHAR) - Model name
serial (VARCHAR) - Serial number
address_ip (VARCHAR) - IP address
id_equipement (VARCHAR) - Equipment ID
date_mise_en_service (DATE) - Service date
garantie (VARCHAR) - Warranty
prix_achat (DECIMAL) - Purchase price
condition (VARCHAR) - Condition
anciennete (INT) - Age
valeur_actuelle (DECIMAL) - Current value
etat_garantie (VARCHAR) - Warranty status
commentaire (TEXT) - Comments
id_categorie (INT) - Category ID
id_departement (INT) - Department ID
marque (VARCHAR) - Brand
archive (TINYINT) - Archive status
```

### Supabase Structure (`stock_models`)
```sql
id (UUID) - Primary key (auto-generated)
model_number (TEXT) - Auto-generated (e.g., MDL-2024-001)
old_id (INTEGER) - Original MySQL ID for reference
old_user_id (INTEGER) - Original MySQL user_id for reference
name (TEXT) - Component name
description (TEXT) - Description
characteristics (TEXT) - Technical characteristics
category_id (UUID) - Link to stock_categories
brand (TEXT) - Brand name
model (TEXT) - Model name
specifications (JSONB) - Technical specs in JSON format
purchase_price (DECIMAL) - Purchase price
sell_price (DECIMAL) - Sell price
is_active (BOOLEAN) - Active status
notes (TEXT) - Comments/notes
created_at (TIMESTAMP WITH TIME ZONE)
updated_at (TIMESTAMP WITH TIME ZONE)
```

### Data Transformation
- `id` → `old_id` (store original MySQL ID)
- `user_id` → `old_user_id` (store original MySQL user_id)
- `name_composant` → `name` (direct mapping)
- `caractere` → `characteristics` (direct mapping)
- `modele` → `model` (direct mapping)
- `marque` → `brand` (direct mapping)
- `prix_achat` → `purchase_price` (direct mapping)
- `valeur_actuelle` → `sell_price` (direct mapping)
- `commentaire` → `notes` (direct mapping)
- `archive` → `is_active` (inverted: 0 → true, 1 → false)
- Technical fields → `specifications` JSONB
- `id_categorie` → `category_id` (mapped to Supabase UUID)

## Migration Steps

### Step 1: Create Enhanced Stock Models Table

Run this SQL in your Supabase SQL Editor:

```sql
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
```

### Step 2: Test the Setup

```bash
npm run debug-stock-models
```

This will:
- Test MySQL connection and show sample data
- Test Supabase connection
- Verify the stock_models table exists
- Test insertion capabilities
- Check category mapping

### Step 3: Run the Migration

```bash
npm run migrate:stock-models
```

## Expected Migration Results

Based on your MySQL data, you should see stock models migrated with:

### Sample Migration Example
| MySQL Data | Supabase Result |
|------------|-----------------|
| `name_composant: "SFMD-PC1434-DT"` | `name: "SFMD-PC1434-DT"` |
| `marque: "DELL"` | `brand: "DELL"` |
| `modele: "OPTIPLEX"` | `model: "OPTIPLEX"` |
| `prix_achat: 1900.00` | `purchase_price: 1900.00` |
| `valeur_actuelle: 1700.00` | `sell_price: 1700.00` |
| `archive: 0` | `is_active: true` |
| `id: 6` | `old_id: 6` |
| `user_id: 36` | `old_user_id: 36` |

### JSON Specifications Example
```json
{
  "serial_number": "16872",
  "ip_address": "100.100.10.10",
  "equipment_id": "SFD-100-10",
  "purchase_date": "2024-06-15",
  "service_date": "2024-08-01",
  "warranty": "oui",
  "condition": "neuf",
  "age": "2",
  "warranty_status": null
}
```

## Features

### Smart Data Mapping
- **Old ID Tracking**: Preserves original MySQL IDs for reference
- **User ID Tracking**: Stores original user assignments
- **Category Mapping**: Maps MySQL category IDs to Supabase UUIDs
- **JSON Specifications**: Consolidates technical details

### Auto-Generated Model Numbers
- **Format**: `MDL-YYYY-XXX` (e.g., MDL-2024-001)
- **Sequential**: Auto-increments for each year
- **Unique**: Ensures no duplicates

### Conflict Resolution
- Uses `upsert` with `onConflict: 'old_id'`
- Existing stock models with the same old_id will be updated
- New stock models will be inserted

### Data Preservation
- Original MySQL IDs are preserved as `old_id`
- Original user IDs are preserved as `old_user_id`
- All technical specifications are preserved in JSON format
- Timestamps are maintained where possible

## Verification

After migration, verify the data in your Supabase dashboard:

1. Go to your Supabase project dashboard
2. Navigate to Table Editor
3. Select the `stock_models` table
4. Verify all stock models are present with correct data
5. Check that model numbers are auto-generated
6. Verify JSON specifications contain technical details

## Troubleshooting

### Common Issues

1. **MySQL Connection Failed**
   - Verify MySQL server is running
   - Check credentials in `config.ts`
   - Ensure database `ticket` exists

2. **Table Not Found**
   - Run the enhanced table creation SQL first
   - Check if the table name is correct

3. **Category Mapping Errors**
   - Ensure stock categories are migrated first
   - Check category name matching between MySQL and Supabase

4. **Permission Errors**
   - Ensure you're using the Service Role Key
   - Check Supabase RLS policies

5. **JSON Specifications Issues**
   - Verify JSONB field is properly created
   - Check data types in specifications

### Debug Commands

```bash
# Test connections and data
npm run debug-stock-models

# Test MySQL data specifically
npm run test-connections

# Run migration with detailed logging
npm run migrate:stock-models
```

## Post-Migration

After successful migration:

1. **Update your application** to use the new stock_models table
2. **Test the stock creation dialog** to ensure it works with the new data
3. **Verify the stock management features** work correctly
4. **Check model number generation** for new entries
5. **Consider removing the old MySQL table** after confirming everything works

## Scripts Reference

| Script | Description |
|--------|-------------|
| `npm run debug-stock-models` | Test setup and connections |
| `npm run migrate:stock-models` | Run the migration |
| `npm run test-connections` | Test database connections |

## Future Considerations

### User Assignment Tracking
- `old_user_id` field allows you to track original user assignments
- You can create assignment tracking tables later if needed

### Category Relationships
- All stock models are linked to categories via `category_id`
- Ensures data integrity and proper categorization

### JSON Specifications
- Flexible structure allows easy addition of new technical fields
- No schema changes needed for new specifications
