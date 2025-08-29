# Subsidiaries Migration Guide

This guide will help you migrate the `societes` table from your MySQL database to the `subsidiaries` table in Supabase.

## Data Mapping

### MySQL Structure (`societes`)
```sql
id (INT) - Primary key
name (VARCHAR) - Subsidiary name
logo (VARCHAR) - Logo URL/path
logo_min (VARCHAR) - Mini logo URL/path
created_at (TIMESTAMP)
updated_at (TIMESTAMP)
```

### Supabase Structure (`subsidiaries`)
```sql
id (UUID) - Primary key (auto-generated)
name (TEXT) - Subsidiary name
image (TEXT) - Logo/image URL
created_at (TIMESTAMP WITH TIME ZONE)
updated_at (TIMESTAMP WITH TIME ZONE)
```

### Data Transformation
- `name` → `name` (direct mapping)
- `logo_min` → `image` (preferred, falls back to `logo`)
- Timestamps are preserved where possible
- New UUIDs are generated for each subsidiary

## Migration Steps

### Step 1: Ensure Subsidiaries Table Exists

The subsidiaries table should already exist in your Supabase project. If not, run this SQL in your Supabase SQL Editor:

```sql
-- Create subsidiaries table
CREATE TABLE IF NOT EXISTS subsidiaries (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  name TEXT UNIQUE NOT NULL,
  image TEXT, -- URL or path to subsidiary logo/image
  created_at TIMESTAMP WITH TIME ZONE DEFAULT TIMEZONE('utc'::text, NOW()) NOT NULL,
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT TIMEZONE('utc'::text, NOW()) NOT NULL
);

-- Add indexes for performance
CREATE INDEX IF NOT EXISTS idx_subsidiaries_name ON subsidiaries(name);

-- Enable Row Level Security (RLS)
ALTER TABLE subsidiaries ENABLE ROW LEVEL SECURITY;

-- Create RLS policies
CREATE POLICY "Allow authenticated users to read subsidiaries" ON subsidiaries
  FOR SELECT USING (auth.role() = 'authenticated');

CREATE POLICY "Allow service role to manage subsidiaries" ON subsidiaries
  FOR ALL USING (auth.role() = 'service_role');

-- Grant permissions
GRANT ALL ON subsidiaries TO authenticated;
GRANT ALL ON subsidiaries TO service_role;
```

### Step 2: Test the Setup

```bash
npm run debug-subsidiaries
```

This will:
- Test MySQL connection and show sample data
- Test Supabase connection
- Verify the subsidiaries table exists
- Test insertion capabilities

### Step 3: Run the Migration

```bash
npm run migrate:subsidiaries
```

## Expected Migration Results

Based on your MySQL data, you should see these subsidiaries migrated:

| MySQL Name | Supabase Name | Logo |
|------------|---------------|------|
| SOFIMED MAROC | SOFIMED MAROC | logos/sofimed-min.png |
| SOFIMED FREE ZONE | SOFIMED FREE ZONE | logos/sofimed-fz-min.png |
| PETRONACO | PETRONACO | logos/petronaco-min.png |
| JENSEN POMPES | JENSEN POMPES | logos/jensen-pompes-min.png |
| SONEPAM | SONEPAM | logos/sonepam-min.png |
| SAID YOU | SAID YOU | logos/said_you.png |

## Features

### Smart Logo Mapping
- **Priority**: `logo_min` is preferred over `logo`
- **Fallback**: If `logo_min` is NULL, uses `logo`
- **Null handling**: If both are NULL, no image is set

### Conflict Resolution
- Uses `upsert` with `onConflict: 'name'`
- Existing subsidiaries with the same name will be updated
- New subsidiaries will be inserted

### Data Preservation
- Original MySQL IDs are logged for reference
- All subsidiaries are preserved
- Timestamps are maintained where possible

## Logo URL Considerations

The migration preserves the original logo paths. You may need to:

1. **Update logo URLs** if they reference local paths
2. **Upload logos to Supabase Storage** for better integration
3. **Update image URLs** to point to your CDN or storage service

## Verification

After migration, verify the data in your Supabase dashboard:

1. Go to your Supabase project dashboard
2. Navigate to Table Editor
3. Select the `subsidiaries` table
4. Verify all subsidiaries are present with correct logos

## Troubleshooting

### Common Issues

1. **MySQL Connection Failed**
   - Verify MySQL server is running
   - Check credentials in `config.ts`
   - Ensure database `ticket` exists

2. **Table Not Found**
   - The subsidiaries table should already exist from your schema
   - Check if the table name is correct

3. **Permission Errors**
   - Ensure you're using the Service Role Key
   - Check Supabase RLS policies

4. **Logo URL Issues**
   - Verify logo paths are accessible
   - Consider uploading logos to Supabase Storage

5. **Duplicate Names**
   - The script handles duplicates with upsert
   - Subsidiaries with the same name will be updated

### Debug Commands

```bash
# Test connections and data
npm run debug-subsidiaries

# Test MySQL data specifically
npm run test-connections

# Run migration with detailed logging
npm run migrate:subsidiaries
```

## Post-Migration

After successful migration:

1. **Update your application** to use the new subsidiaries table
2. **Test the subsidiary creation dialog** to ensure it works with the new data
3. **Verify the subsidiary management features** work correctly
4. **Consider updating logo URLs** to use Supabase Storage or your CDN
5. **Consider removing the old MySQL table** after confirming everything works

## Scripts Reference

| Script | Description |
|--------|-------------|
| `npm run debug-subsidiaries` | Test setup and connections |
| `npm run migrate:subsidiaries` | Run the migration |
| `npm run test-connections` | Test database connections |

## Logo Management

### Current Logo Paths
Your subsidiaries have these logo paths:
- `logos/sofimed-min.png`
- `logos/sofimed-fz-min.png`
- `logos/petronaco-min.png`
- `logos/jensen-pompes-min.png`
- `logos/sonepam-min.png`
- `logos/said_you.png`

### Recommended Actions
1. **Upload logos to Supabase Storage** for better integration
2. **Update image URLs** in the subsidiaries table
3. **Set up a CDN** for better performance
4. **Create logo variants** (thumbnail, full-size) if needed
