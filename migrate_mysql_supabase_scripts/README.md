# MySQL to Supabase Migration Scripts

This directory contains scripts to migrate data from a local MySQL database to Supabase.

## Structure

- `static-data/` - Scripts for migrating static/lookup data
- `dynamic-data/` - Scripts for migrating dynamic data (tickets, users, etc.)
- `utils/` - Utility functions and helpers

## Usage

1. Ensure your local MySQL server is running with database name `ticket`
2. Update connection details in the scripts if needed
3. Run scripts in order (static data first, then dynamic data)

## Static Data Migration

Static data includes:
- Ticket categories
- Priorities
- Statuses
- Departments
- Subsidiaries

## Dynamic Data Migration

Dynamic data includes:
- User profiles
- Tickets
- Comments
- Attachments
- Logs
