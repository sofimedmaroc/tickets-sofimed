# Internal Ticket System Database Schema

This database schema supports a **chat-style internal ticket system** where departments and subsidiaries can submit support tickets through a messaging interface.

## 🗄️ Database Structure

### Core Tables

#### 1. **profiles** (`01_profiles.sql`)
Stores user information after Supabase Auth user creation.
- Links to Supabase Auth users
- Department and subsidiary tracking
- Role-based access control (user/agent/admin)
- Auto-created on user signup

#### 2. **tickets** (`02_tickets.sql`)
Main ticket storage with chat enhancements.
- Auto-generated ticket numbers (TKT-2025-0001)
- Priority and status tracking
- Assignment system
- **Chat fields**: `last_message_at`, `last_message_by`, `unread_count`

#### 3. **ticket_comments** (`04_comments.sql`)
The core of the chat system - stores all messages/comments.
- Public vs internal comments
- File attachments support
- Real-time conversation flow

#### 4. **logs** (`03_logs.sql`)
Basic audit trail for system activities.
- Tracks changes with before/after states
- Automatic logging via triggers

### Chat Enhancement Tables (`05_chat_enhancements.sql`)

#### 5. **message_read_status**
- Tracks which messages have been read by whom
- Powers unread indicators and message status

## 🔍 Database Views

### **ticket_chat_list**
Optimized view for the chat sidebar showing:
- Ticket info with creator details
- Last message preview and sender
- Unread counts
- Sorted by last activity

### **ticket_conversation**
Complete conversation view showing:
- All messages with sender details
- Attachment information
- Chronological order

## 🔧 Functions

### **Chat Functions**
- `mark_message_as_read()` - Mark individual messages as read
- `mark_ticket_as_read()` - Mark entire ticket conversation as read

### **Utility Functions**
- `generate_ticket_number()` - Auto-generate sequential ticket numbers
- `update_ticket_last_message()` - Auto-update ticket metadata on new messages

## 📊 Key Features Supported

### ✅ Chat Interface
- **Real-time messaging** interface
- **Message read status** and unread counts
- **File attachments** on messages
- **Internal vs public** comments

### ✅ Ticket Management
- **Auto-generated ticket numbers**
- **Priority and status tracking**
- **Assignment system**
- **Department/subsidiary organization**
- **Tags and custom fields**

### ✅ Basic Audit
- **Change tracking** for tickets and comments
- **Activity logging** with before/after states
- **User activity tracking**

### ✅ Performance
- **Optimized indexes** for chat queries
- **Efficient views** for common operations
- **Proper foreign key relationships**

## 🚀 Deployment Order

Execute the SQL files in this order:

1. `01_profiles.sql` - User management
2. `02_tickets.sql` - Core ticket system
3. `03_logs.sql` - Basic audit logging
4. `04_comments.sql` - Chat/messaging
5. `05_chat_enhancements.sql` - Chat features

For an existing deployment, apply `22_ticket_status_tracking.sql` before deploying
the ticket status tracking application changes. It adds the `processing` status
and records subsequent status transitions atomically in `logs`. Earlier changes
are not reconstructed when their actor cannot be verified.

## 📱 Chat Interface Support

The schema is designed to support a chat-like interface similar to modern messaging apps:

- **Left sidebar**: Recent tickets list with unread indicators
- **Main area**: Chat conversation with messages
- **Message status**: Read/unread tracking
- **Rich content**: File attachments

## 🔮 Future Enhancements

The simplified schema can be easily extended with:
- Row Level Security (RLS) for multi-tenant access
- Real-time features (typing indicators, reactions)
- Advanced notifications (@mentions)
- Message threading/replies
- Push notifications
- Advanced file sharing

## 📋 Example Queries

### Get tickets for chat sidebar
```sql
SELECT * FROM ticket_chat_list 
WHERE created_by = $user_id OR assigned_to = $user_id
ORDER BY last_message_at DESC NULLS LAST;
```

### Get conversation messages
```sql
SELECT * FROM ticket_conversation 
WHERE ticket_id = $ticket_id
ORDER BY message_created_at ASC;
```

### Mark ticket as read
```sql
SELECT mark_ticket_as_read($ticket_id, $user_id);
```

## 🏗️ Foundation Ready

This simplified schema provides a solid foundation for your chat-style ticket system:

- ✅ **No RLS complexity** - easier to develop and debug initially
- ✅ **Core chat functionality** - messages, read status, attachments
- ✅ **Essential ticket management** - status, priority, assignment
- ✅ **Basic audit trail** - track important changes
- ✅ **Optimized for chat UI** - views and functions ready for frontend
- ✅ **Extensible design** - easy to add advanced features later

You can start building your UI with this foundation and add more sophisticated features as your system grows! 