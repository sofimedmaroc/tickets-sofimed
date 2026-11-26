# Supabase Setup Guide

## 🚀 Getting Started with Supabase

### 1. Create Supabase Project
1. Go to [supabase.com](https://supabase.com)
2. Create a new project
3. Wait for the database to be set up

### 2. Environment Variables
Create a `.env.local` file in your project root:

```env
NEXT_PUBLIC_SUPABASE_URL=your_supabase_project_url
NEXT_PUBLIC_SUPABASE_ANON_KEY=your_supabase_anon_key
```

**Get these values from:**
- Supabase Dashboard → Settings → API
- `URL` = Your project URL
- `anon/public` = Your anon key

### 3. Database Setup
Run the complete schema from `db/complete_schema.sql`:

1. Go to Supabase Dashboard → SQL Editor
2. Copy and paste the entire content of `db/complete_schema.sql`
3. Click "Run" to execute the schema

### 4. Test the Integration
1. Start your development server: `npm run dev`
2. Navigate to `/test` to see the dashboard
3. Try creating users and tickets
4. Verify data appears in your Supabase dashboard

## 🔐 Authentication Architecture

### Current Demo Setup
The current implementation creates users directly in the `profiles` table for demo/testing purposes:

```typescript
// Demo user creation (current)
const userId = crypto.randomUUID()
const userDataWithId = { ...userData, id: userId }
await supabase.from('profiles').insert([userDataWithId])
```

### Production Supabase Auth Flow
In a production environment, you should use Supabase Auth:

```typescript
// Production flow (recommended)
// 1. Create user in Supabase Auth
const { data: authData } = await supabase.auth.admin.createUser({
  email: userData.email,
  password: 'temporary_password',
  email_confirm: true,
  user_metadata: { full_name: userData.full_name }
})

// 2. Database trigger automatically creates profile
// (handled by handle_new_user() function in schema)

// 3. Update profile with additional info
await supabase.from('profiles')
  .update({ department, subsidiary, role })
  .eq('id', authData.user.id)
```

### Database Trigger (Already in Schema)
The schema includes a trigger that automatically creates profiles:

```sql
-- Function to automatically create profile on user signup
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS TRIGGER AS $$
BEGIN
  INSERT INTO public.profiles (id, email, full_name)
  VALUES (NEW.id, NEW.email, NEW.raw_user_meta_data->>'full_name');
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- Trigger to call the function on user creation
CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE PROCEDURE public.handle_new_user();
```

## 🎯 Features Implemented

### ✅ Server-Side Rendering
- All data fetching happens on the server
- Optimized with React `cache()` function
- Parallel data fetching with `Promise.all`

### ✅ Server Actions
- Forms submit via Server Actions
- Automatic revalidation after mutations
- No client-side JavaScript needed for forms

### ✅ Optimized Queries
- Uses database views for complex queries
- Efficient user lookups with batched requests
- Cached functions prevent duplicate queries

### ✅ Following Next.js 15 Best Practices
- Server Components by default
- Client Components only when needed
- Proper Suspense boundaries
- Loading states with meaningful skeletons

## 📋 Database Schema

The system includes:
- **Profiles**: User management (no employee_id field)
- **Tickets**: Support ticket system
- **Comments**: Chat-style conversations
- **Logs**: Activity tracking
- **Views**: Optimized queries for chat interface

## 🔧 Architecture

```
lib/
├── supabase.ts          # Supabase client configuration
├── data.ts              # Server-side data functions (cached)
├── actions.ts           # Server Actions for mutations
└── client-data.ts       # Client-side utilities

app/test/
├── page.tsx             # Dashboard (server-rendered)
├── users/
│   ├── page.tsx         # Users list (server component)
│   └── new/page.tsx     # Create user form (server action)
└── tickets/
    ├── page.tsx         # Tickets list (server component)
    ├── new/page.tsx     # Create ticket form (server action)
    └── [id]/page.tsx    # Ticket chat view (server component)
```

## 🎨 UI Components

Using Shadcn UI with:
- Server-side form handling
- Loading skeletons
- Responsive design
- Accessible components

## 🚧 Migration to Production Auth

To migrate to full Supabase Auth:

1. **Update Environment**: Add service role key for admin operations
2. **Modify createUser**: Use `supabase.auth.admin.createUser()`
3. **Add Email Invitations**: Send proper invitation emails
4. **Add Login System**: Implement login/logout functionality
5. **Add Auth Guards**: Protect routes with authentication

## ✅ Current Status

- ✅ Database schema with auth trigger
- ✅ Demo user creation working
- ✅ All CRUD operations functional
- ✅ Server-side rendering optimized
- 🔄 Ready for production auth migration

Ready to test your chat-style ticket system.

## Ticket status emails and closed conversations

Status-change emails are sent by the `ticket-status-email` Supabase Edge Function
through the Resend HTTP API. This is separate from the existing Microsoft SMTP
transport used by the Next.js email service.

1. Verify a sender domain in Resend and create an API key.
2. In Supabase Dashboard → Edge Functions → Secrets, configure:
   - `RESEND_API_KEY`
   - `TICKET_STATUS_EMAIL_FROM` with the verified sender address
   - `TICKET_STATUS_EMAIL_FUNCTION_SECRET` with a long random secret
3. Configure the same `TICKET_STATUS_EMAIL_FUNCTION_SECRET` in the Next.js
   server environment. Do not use a `NEXT_PUBLIC_` prefix or expose it to the
   browser.
4. Confirm `_db/08_add_participants_column.sql` has been applied; it defines
   the access check used for tickets with JSONB participants. Run or re-run
   `_db/12_secure_ticket_messages.sql` in the Supabase SQL Editor to protect
   message insertion and prevent the ticket owner from messaging after
   confirming the resolution.
5. Configure `ADMIN_EMAILS` and the existing Next.js SMTP settings
   (`SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASSWORD`) to send resolution
   confirmation emails to administrators.
6. Link the Supabase CLI to the project and deploy:

   ```sh
   supabase functions deploy ticket-status-email --project-ref <PROJECT_REF>
   ```

The application changes a ticket's status first and reports an email failure
separately; email delivery failures do not undo the status update. The sender
address is looked up from the ticket creator's `profiles.email` value.