import { createMySQLConnection, createSupabaseClient } from '../utils/database-connections'

// Define the new categories based on your requirements
const NEW_CATEGORIES = [
  { name: 'Odoo/Open', description: 'Odoo and Open Source related issues' },
  { name: 'Office 365', description: 'Microsoft Office 365 related issues' },
  { name: 'Support IT', description: 'General IT support issues' },
  { name: 'Autre', description: 'Other miscellaneous issues' }
]

// Legacy categories mapping (for backward compatibility)
const LEGACY_CATEGORIES = [
  'IT Support',
  'HR',
  'Finance', 
  'Facilities',
  'Marketing',
  'Operations',
  'General'
]

export async function migrateCategories() {
  console.log('🚀 Starting categories migration...')
  
  try {
    const supabase = createSupabaseClient()
    
    // First, let's create a categories table if it doesn't exist
    console.log('📋 Creating categories table...')
    
    // Try to create the table using exec_sql first, fallback to direct approach
    let tableCreated = false
    
    try {
      const { error: createTableError } = await supabase.rpc('exec_sql', {
        sql: `
          CREATE TABLE IF NOT EXISTS categories (
            id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
            name TEXT UNIQUE NOT NULL,
            description TEXT,
            is_active BOOLEAN DEFAULT true,
            created_at TIMESTAMP WITH TIME ZONE DEFAULT TIMEZONE('utc'::text, NOW()) NOT NULL,
            updated_at TIMESTAMP WITH TIME ZONE DEFAULT TIMEZONE('utc'::text, NOW()) NOT NULL
          );
          
          -- Add index for performance
          CREATE INDEX IF NOT EXISTS idx_categories_name ON categories(name);
          CREATE INDEX IF NOT EXISTS idx_categories_active ON categories(is_active);
        `
      })
      
      if (createTableError) {
        console.log('⚠️  exec_sql function not available, trying direct table creation...')
        throw createTableError
      }
      
      tableCreated = true
      console.log('✅ Categories table created/verified using exec_sql')
      
    } catch (error) {
      console.log('⚠️  exec_sql not available, table creation will be handled by Supabase schema')
      console.log('📝 Please ensure the categories table exists in your Supabase schema')
    }
    
    // Insert new categories
    console.log('📝 Inserting new categories...')
    
    for (const category of NEW_CATEGORIES) {
      const { error: insertError } = await supabase
        .from('categories')
        .upsert({
          name: category.name,
          description: category.description,
          is_active: true
        }, {
          onConflict: 'name'
        })
      
      if (insertError) {
        console.error(`❌ Error inserting category ${category.name}:`, insertError)
      } else {
        console.log(`✅ Category "${category.name}" inserted/updated`)
      }
    }
    
    // Insert legacy categories as inactive (for reference)
    console.log('📝 Inserting legacy categories as inactive...')
    
    for (const categoryName of LEGACY_CATEGORIES) {
      const { error: insertError } = await supabase
        .from('categories')
        .upsert({
          name: categoryName,
          description: `Legacy category: ${categoryName}`,
          is_active: false
        }, {
          onConflict: 'name'
        })
      
      if (insertError) {
        console.error(`❌ Error inserting legacy category ${categoryName}:`, insertError)
      } else {
        console.log(`✅ Legacy category "${categoryName}" inserted as inactive`)
      }
    }
    
    // Verify the migration
    console.log('🔍 Verifying migration...')
    
    const { data: categories, error: selectError } = await supabase
      .from('categories')
      .select('*')
      .order('name')
    
    if (selectError) {
      console.error('❌ Error verifying categories:', selectError)
      return false
    }
    
    console.log('📊 Migration Results:')
    console.log(`Total categories: ${categories.length}`)
    console.log('Active categories:')
    categories.filter(c => c.is_active).forEach(c => {
      console.log(`  - ${c.name}: ${c.description}`)
    })
    
    console.log('✅ Categories migration completed successfully!')
    return true
    
  } catch (error) {
    console.error('❌ Categories migration failed:', error)
    return false
  }
}

// Run the migration if this file is executed directly
if (require.main === module) {
  migrateCategories()
    .then(success => {
      if (success) {
        console.log('🎉 Categories migration completed!')
        process.exit(0)
      } else {
        console.log('💥 Categories migration failed!')
        process.exit(1)
      }
    })
    .catch(error => {
      console.error('💥 Unexpected error:', error)
      process.exit(1)
    })
}
