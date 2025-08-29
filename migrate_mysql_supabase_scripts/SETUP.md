# MySQL to Supabase Migration Setup Guide

This guide will help you set up and run the migration scripts to move static data from your local MySQL database to Supabase.

## Prerequisites

1. **Local MySQL Server** running with database name `ticket`
2. **Supabase Project** with the ticket system schema already deployed
3. **Node.js** (v16 or higher)
4. **TypeScript** and **ts-node** (will be installed as dependencies)

## Setup Steps

### 1. Install Dependencies

```bash
cd migrate_mysql_supabase_scripts
npm install
```

### 2. Configure Database Connections

Create a `config.ts` file by copying the example:

```bash
cp config.example.ts config.ts
```

Edit `config.ts` with your actual database credentials:

```typescript
export const config = {
  supabase: {
    url: 'https://your-project.supabase.co',
    serviceRoleKey: 'your-service-role-key'
  },
  mysql: {
    host: 'localhost',
    user: 'root',
    password: 'your-mysql-password',
    database: 'ticket',
    port: 3306
  }
}
```

**Important:** Use the Supabase **Service Role Key** (not the anon key) for admin operations.

### 3. Test Connections

Before running migrations, test your database connections:

```bash
npm run test-connections
```

You should see:
```
✅ MySQL connection successful
✅ Supabase connection successful
🎉 All connections successful!
```

### 4. Run Static Data Migration

Migrate all static data (categories, priorities, etc.):

```bash
npm run migrate:all-static
```

Or run individual migrations:

```bash
npm run migrate:categories
```

### 5. Update Ticket Dialog Component

Update the ticket create dialog with the new categories:

```bash
npm run update-dialog
```

This will automatically update `components/ticket-create-dialog.tsx` with the new categories:
- Odoo/Open
- Office 365
- Support IT
- Autre

## Migration Details

### Categories Migration

The categories migration will:

1. **Create a categories table** in Supabase if it doesn't exist
2. **Insert new categories** as active:
   - Odoo/Open
   - Office 365
   - Support IT
   - Autre
3. **Insert legacy categories** as inactive (for reference):
   - IT Support
   - HR
   - Finance
   - Facilities
   - Marketing
   - Operations
   - General

### Database Schema

The migration creates a `categories` table with the following structure:

```sql
CREATE TABLE categories (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  name TEXT UNIQUE NOT NULL,
  description TEXT,
  is_active BOOLEAN DEFAULT true,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);
```

## Troubleshooting

### Connection Issues

1. **MySQL Connection Failed**
   - Verify MySQL server is running
   - Check credentials in `config.ts`
   - Ensure database `ticket` exists

2. **Supabase Connection Failed**
   - Verify Supabase project URL
   - Use Service Role Key (not anon key)
   - Check if Supabase project is active

### Migration Issues

1. **Categories Already Exist**
   - The script uses `upsert` with `onConflict: 'name'`
   - Existing categories will be updated, not duplicated

2. **Permission Errors**
   - Ensure you're using the Service Role Key
   - Check Supabase RLS policies

## Next Steps

After running static data migrations:

1. **Update your application** to use the new categories
2. **Create dynamic data migration scripts** for:
   - User profiles
   - Tickets
   - Comments
   - Attachments
3. **Test the migration** with a small dataset first
4. **Run full migration** when ready

## Scripts Reference

| Script | Description |
|--------|-------------|
| `npm run test-connections` | Test database connections |
| `npm run migrate:categories` | Migrate categories only |
| `npm run migrate:all-static` | Migrate all static data |
| `npm run update-dialog` | Update ticket dialog component |
| `npm run build` | Build TypeScript files |
| `npm run dev` | Run with ts-node |
