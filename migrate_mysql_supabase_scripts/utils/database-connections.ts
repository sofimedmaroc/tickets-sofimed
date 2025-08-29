import mysql from 'mysql2/promise'
import { createClient } from '@supabase/supabase-js'
import dotenv from 'dotenv'

dotenv.config()

// Try to import config, fallback to environment variables
let config: any = {}
try {
  config = require('../config').config
} catch (error) {
  console.log('⚠️  config.ts not found, using environment variables')
}

// MySQL Connection Configuration
export const mysqlConfig = {
  host: config.mysql?.host || process.env.MYSQL_HOST || 'localhost',
  user: config.mysql?.user || process.env.MYSQL_USER || 'root',
  password: config.mysql?.password || process.env.MYSQL_PASSWORD || '',
  database: config.mysql?.database || process.env.MYSQL_DATABASE || 'ticket',
  port: parseInt(config.mysql?.port || process.env.MYSQL_PORT || '3306')
}

// Supabase Configuration
export const supabaseConfig = {
  url: config.supabase?.url || process.env.NEXT_PUBLIC_SUPABASE_URL!,
  key: config.supabase?.serviceRoleKey || process.env.SUPABASE_SERVICE_ROLE_KEY! // Use service role key for admin operations
}

// MySQL Connection Pool
export const createMySQLConnection = () => {
  return mysql.createConnection(mysqlConfig)
}

// Supabase Client
export const createSupabaseClient = () => {
  return createClient(supabaseConfig.url, supabaseConfig.key)
}

// Test connections
export const testConnections = async () => {
  try {
    // Test MySQL
    const mysqlConn = await createMySQLConnection()
    await mysqlConn.ping()
    console.log('✅ MySQL connection successful')
    await mysqlConn.end()

    // Test Supabase
    const supabase = createSupabaseClient()
    const { data, error } = await supabase.from('profiles').select('count').limit(1)
    if (error) throw error
    console.log('✅ Supabase connection successful')

    return true
  } catch (error) {
    console.error('❌ Connection test failed:', error)
    return false
  }
}
