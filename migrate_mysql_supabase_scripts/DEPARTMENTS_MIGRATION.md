# Departments Migration Guide

This guide will help you migrate the `dept` table from your MySQL database to the `departments` table in Supabase.

## Data Mapping

### MySQL Structure (`dept`)
```sql
id (INT) - Primary key
nom_departement (VARCHAR) - Department name
created_at (TIMESTAMP)
updated_at (TIMESTAMP)
```

### Supabase Structure (`departments`)
```sql
id (UUID) - Primary key (auto-generated)
name (TEXT) - Department name
created_at (TIMESTAMP WITH TIME ZONE)
updated_at (TIMESTAMP WITH TIME ZONE)
```

### Data Transformation
- `nom_departement` → `name`
- Timestamps are preserved where possible
- New UUIDs are generated for each department

## Migration Steps

### Step 1: Ensure Departments Table Exists

The departments table should already exist in your Supabase project. If not, run this SQL in your Supabase SQL Editor:

```sql
-- Create departments table
CREATE TABLE IF NOT EXISTS departments (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  name TEXT UNIQUE NOT NULL,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT TIMEZONE('utc'::text, NOW()) NOT NULL,
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT TIMEZONE('utc'::text, NOW()) NOT NULL
);

-- Add indexes for performance
CREATE INDEX IF NOT EXISTS idx_departments_name ON departments(name);

-- Enable Row Level Security (RLS)
ALTER TABLE departments ENABLE ROW LEVEL SECURITY;

-- Create RLS policies
CREATE POLICY "Allow authenticated users to read departments" ON departments
  FOR SELECT USING (auth.role() = 'authenticated');

CREATE POLICY "Allow service role to manage departments" ON departments
  FOR ALL USING (auth.role() = 'service_role');

-- Grant permissions
GRANT ALL ON departments TO authenticated;
GRANT ALL ON departments TO service_role;
```

### Step 2: Test the Setup

```bash
npm run debug-departments
```

This will:
- Test MySQL connection and show sample data
- Test Supabase connection
- Verify the departments table exists
- Test insertion capabilities

### Step 3: Run the Migration

```bash
npm run migrate:departments
```

## Expected Migration Results

Based on your MySQL data, you should see these departments migrated:

| MySQL Name | Supabase Name |
|------------|---------------|
| Service Achats | Service Achats |
| Département commercial | Département commercial |

## Features

### Simple Mapping
- Direct mapping from `nom_departement` to `name`
- No complex transformations needed
- Preserves original department names

### Conflict Resolution
- Uses `upsert` with `onConflict: 'name'`
- Existing departments with the same name will be updated
- New departments will be inserted

### Data Preservation
- Original MySQL IDs are logged for reference
- All departments are preserved
- Timestamps are maintained where possible

## Verification

After migration, verify the data in your Supabase dashboard:

1. Go to your Supabase project dashboard
2. Navigate to Table Editor
3. Select the `departments` table
4. Verify all departments are present

## Troubleshooting

### Common Issues

1. **MySQL Connection Failed**
   - Verify MySQL server is running
   - Check credentials in `config.ts`
   - Ensure database `ticket` exists

2. **Table Not Found**
   - The departments table should already exist from your schema
   - Check if the table name is correct

3. **Permission Errors**
   - Ensure you're using the Service Role Key
   - Check Supabase RLS policies

4. **Duplicate Names**
   - The script handles duplicates with upsert
   - Departments with the same name will be updated

### Debug Commands

```bash
# Test connections and data
npm run debug-departments

# Test MySQL data specifically
npm run test-connections

# Run migration with detailed logging
npm run migrate:departments
```

## Post-Migration

After successful migration:

1. **Update your application** to use the new departments table
2. **Test the department creation dialog** to ensure it works with the new data
3. **Verify the department management features** work correctly
4. **Consider removing the old MySQL table** after confirming everything works

## Scripts Reference

| Script | Description |
|--------|-------------|
| `npm run debug-departments` | Test setup and connections |
| `npm run migrate:departments` | Run the migration |
| `npm run test-connections` | Test database connections |
