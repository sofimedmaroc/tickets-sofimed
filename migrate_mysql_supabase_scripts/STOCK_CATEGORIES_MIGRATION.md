# Stock Categories Migration Guide

This guide will help you migrate the `category_stock` table from your MySQL database to the `stock_categories` table in Supabase.

## Data Mapping

### MySQL Structure (`category_stock`)
```sql
id (INT) - Primary key
nom_categorie (VARCHAR) - Category name
type (VARCHAR) - Category type ('pc' or 'phone')
created_at (TIMESTAMP)
updated_at (TIMESTAMP)
```

### Supabase Structure (`stock_categories`)
```sql
id (UUID) - Primary key (auto-generated)
name (TEXT) - Category name
description (TEXT) - Category description
icon (TEXT) - Category icon (emoji)
is_active (BOOLEAN) - Category status
created_at (TIMESTAMP WITH TIME ZONE)
updated_at (TIMESTAMP WITH TIME ZONE)
```

### Data Transformation
- `nom_categorie` → `name`
- `type` → `icon` (mapped: 'pc' → '💻', 'phone' → '📱')
- `description` → Auto-generated: "Migrated from MySQL - Type: {type}"
- `is_active` → Always `true` for migrated categories

## Migration Steps

### Step 1: Create the Stock Categories Table

Run this SQL in your Supabase SQL Editor:

```sql
-- Copy the contents of sql/create-stock-categories-table.sql
```

### Step 2: Test the Setup

```bash
npm run debug-stock-categories
```

This will:
- Test MySQL connection and show sample data
- Test Supabase connection
- Verify the stock_categories table exists
- Test insertion capabilities

### Step 3: Run the Migration

```bash
npm run migrate:stock-categories
```

## Expected Migration Results

Based on your MySQL data, you should see these categories migrated:

| MySQL Name | Type | Supabase Icon | Description |
|------------|------|---------------|-------------|
| Imprimantes | pc | 💻 | Migrated from MySQL - Type: pc |
| Portable | phone | 📱 | Migrated from MySQL - Type: phone |
| Unité Centrale | pc | 💻 | Migrated from MySQL - Type: pc |
| Matériel de bureau | pc | 💻 | Migrated from MySQL - Type: pc |
| Téléphone fixe | phone | 📱 | Migrated from MySQL - Type: phone |
| Accessoires | pc | 💻 | Migrated from MySQL - Type: pc |
| Accessoires | phone | 📱 | Migrated from MySQL - Type: phone |
| Ordinateur Portable | pc | 💻 | Migrated from MySQL - Type: pc |
| Ordinateur de bureau | pc | 💻 | Migrated from MySQL - Type: pc |

## Features

### Smart Icon Mapping
- `pc` type → 💻 (laptop/computer icon)
- `phone` type → 📱 (phone icon)
- Default → 📦 (package icon)

### Conflict Resolution
- Uses `upsert` with `onConflict: 'name'`
- Existing categories with the same name will be updated
- New categories will be inserted

### Data Preservation
- Original MySQL IDs are logged for reference
- All categories are marked as active
- Timestamps are preserved where possible

## Verification

After migration, verify the data in your Supabase dashboard:

1. Go to your Supabase project dashboard
2. Navigate to Table Editor
3. Select the `stock_categories` table
4. Verify all categories are present and active

## Troubleshooting

### Common Issues

1. **MySQL Connection Failed**
   - Verify MySQL server is running
   - Check credentials in `config.ts`
   - Ensure database `ticket` exists

2. **Table Not Found**
   - Run the SQL from Step 1 to create the table
   - Check if the table name is correct

3. **Permission Errors**
   - Ensure you're using the Service Role Key
   - Check Supabase RLS policies

4. **Duplicate Names**
   - The script handles duplicates with upsert
   - Categories with the same name will be updated

### Debug Commands

```bash
# Test connections and data
npm run debug-stock-categories

# Test MySQL data specifically
npm run test-connections

# Run migration with detailed logging
npm run migrate:stock-categories
```

## Post-Migration

After successful migration:

1. **Update your application** to use the new stock_categories table
2. **Test the category creation dialog** to ensure it works with the new data
3. **Verify the stock management features** work correctly
4. **Consider removing the old MySQL table** after confirming everything works

## Scripts Reference

| Script | Description |
|--------|-------------|
| `npm run debug-stock-categories` | Test setup and connections |
| `npm run migrate:stock-categories` | Run the migration |
| `npm run test-connections` | Test database connections |
