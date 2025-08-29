-- Create the exec_sql function for Supabase
-- Run this in your Supabase SQL Editor

-- Function to execute raw SQL (for admin operations)
CREATE OR REPLACE FUNCTION exec_sql(sql text)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
BEGIN
  EXECUTE sql;
END;
$$;

-- Grant execute permission to authenticated users
GRANT EXECUTE ON FUNCTION exec_sql(text) TO authenticated;

-- Grant execute permission to service_role
GRANT EXECUTE ON FUNCTION exec_sql(text) TO service_role;

-- Example usage:
-- SELECT exec_sql('CREATE TABLE IF NOT EXISTS test_table (id serial PRIMARY KEY, name text)');
