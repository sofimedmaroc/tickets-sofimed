// Copy this file to config.ts and update with your actual values

export const config = {
  // Supabase Configuration
  supabase: {
    url: process.env.NEXT_PUBLIC_SUPABASE_URL || 'your_supabase_project_url',
    serviceRoleKey: process.env.SUPABASE_SERVICE_ROLE_KEY || 'your_supabase_service_role_key'
  },
  
  
  // MySQL Configuration
  mysql: {
    host: process.env.MYSQL_HOST || 'localhost',
    user: process.env.MYSQL_USER || 'root',
    password: process.env.MYSQL_PASSWORD || '',
    database: process.env.MYSQL_DATABASE || 'ticket',
    port: parseInt(process.env.MYSQL_PORT || '3306')
  }
}

// Required environment variables:
// NEXT_PUBLIC_SUPABASE_URL - Your Supabase project URL
// SUPABASE_SERVICE_ROLE_KEY - Your Supabase service role key (for admin operations)
// MYSQL_HOST - MySQL host (default: localhost)
// MYSQL_USER - MySQL username (default: root)
// MYSQL_PASSWORD - MySQL password
// MYSQL_DATABASE - MySQL database name (default: ticket)
// MYSQL_PORT - MySQL port (default: 3306)
