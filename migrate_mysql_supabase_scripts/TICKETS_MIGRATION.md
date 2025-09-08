# TICKETS MIGRATION GUIDE

This guide covers migrating tickets and comments from MySQL to Supabase.

## Overview

The tickets migration strategy:
1. **MySQL ticket description** → First message in `ticket_messages`
2. **MySQL ticket metadata** → Supabase `tickets` table
3. **MySQL comments** → Additional messages in `ticket_messages`
4. **Participants system** → Creator + Agent in JSONB array

## Migration Mapping

### Tickets Table Mapping

| MySQL Column | Supabase Column | Transformation |
|--------------|-----------------|----------------|
| `id` | `old_id` | Direct copy (for tracking) |
| `user_id` | `created_by` | Map via `profiles.old_id` → `profiles.id` |
| `title` | `title` | Direct copy |
| `description` | ❌ **First Message** | Moved to `ticket_messages.content` |
| `priority` | `priority` | Direct copy |
| `status` | `status` | Direct copy |
| `agent_id` | `participants` | Add to participants JSONB array |
| `user_id` | `participants` | Add as creator to participants JSONB |
| `id_societe` | `subsidiary` | Map via `subsidiaries.old_id` → `subsidiaries.name` |
| `created_at` | `created_at` | Direct copy |
| `updated_at` | `updated_at` | Direct copy |

### Comments Table Mapping

| MySQL Column | Supabase Column | Transformation |
|--------------|-----------------|----------------|
| `ticket_id` | `ticket_id` | Map via `tickets.old_id` → `tickets.id` |
| `user_id` | `sender_id` | Map via `profiles.old_id` → `profiles.id` |
| `message` | `content` | Direct copy |
| `created_at` | `created_at` | Direct copy |
| `updated_at` | `updated_at` | Direct copy |

### Participants JSONB Structure

```json
[
  {
    "type": "user",
    "value": "uuid-of-creator",
    "added_at": "2024-10-02T09:04:30Z",
    "is_creator": true
  },
  {
    "type": "user", 
    "value": "uuid-of-agent",
    "added_at": "2024-10-02T09:04:30Z",
    "is_creator": false
  }
]
```

## Prerequisites

1. **Run previous migrations first:**
   ```bash
   npm run migrate:users
   npm run migrate:subsidiaries
   npm run migrate:departments
   ```

2. **Add old_id to tickets table:**
   ```bash
   npm run setup-tickets-migration
   # Then run the SQL in Supabase SQL Editor
   ```

## Running the Migration

### 1. Debug/Analyze Data

First, analyze the data to understand what will be migrated:

```bash
npm run debug-tickets
```

This shows:
- MySQL tickets (first 5)
- Profile mappings (old_id → UUID)
- Subsidiary mappings
- Existing migrated tickets
- Table schemas

### 2. Test Migration (5 tickets)

Run a test migration with just 5 tickets:

```bash
npm run migrate:tickets
```

This will:
- Migrate 5 most recent tickets
- Create first message from ticket description
- Set up participants with creator + agent
- Show detailed progress

### 3. Migrate Comments

After tickets are migrated successfully, migrate the comments:

```bash
npm run migrate:ticket-comments
```

This will:
- Find comments for migrated tickets
- Convert comments to ticket messages
- Maintain chronological order

### 4. Verify Migration

Run debug again to verify:

```bash
npm run debug-tickets
```

Check:
- Tickets have correct participants
- Messages are in correct order
- First message is from ticket description
- Comment messages follow after

## Full Migration

Once testing is successful, run full migration:

1. **Edit the migration scripts** to disable test mode:
   ```typescript
   // In migrate-tickets.ts, change:
   migrateTickets(false) // Full migration instead of test mode

   // In migrate-ticket-comments.ts, change:
   migrateTicketComments(false) // Full migration
   ```

2. **Run full migrations:**
   ```bash
   npm run migrate:tickets
   npm run migrate:ticket-comments
   ```

## Important Notes

1. **Order matters**: Migrate tickets first, then comments
2. **Dependencies**: Users, subsidiaries must be migrated first
3. **Participants**: Creator always has `is_creator: true`
4. **First message**: Always created from ticket description
5. **Timestamps**: Preserved from MySQL
6. **Test mode**: Always test with 5 tickets first

## Troubleshooting

### Common Issues

1. **Profile not found**: Ensure users migration is complete
2. **Subsidiary not found**: Ensure subsidiaries migration is complete
3. **Duplicate old_id**: Check for existing migrated tickets
4. **Missing description**: Some tickets might have empty descriptions

### Error Recovery

If migration fails partway:
1. Check which tickets were migrated: `npm run debug-tickets`
2. Delete migrated tickets if needed: Use Supabase dashboard
3. Fix the issue and re-run migration

## Testing Queries

After migration, test with these queries in Supabase:

```sql
-- Check migrated tickets
SELECT 
  old_id, title, status, participants,
  (SELECT COUNT(*) FROM ticket_messages WHERE ticket_id = tickets.id) as message_count
FROM tickets 
WHERE old_id IS NOT NULL
LIMIT 10;

-- Check ticket messages
SELECT 
  tm.content, tm.created_at, p.full_name as sender,
  t.old_id as original_ticket_id
FROM ticket_messages tm
JOIN tickets t ON tm.ticket_id = t.id  
JOIN profiles p ON tm.sender_id = p.id
WHERE t.old_id IS NOT NULL
ORDER BY t.old_id, tm.created_at;

-- Check participants structure
SELECT old_id, title, participants
FROM tickets 
WHERE old_id IS NOT NULL
AND jsonb_array_length(participants) > 0;
```
