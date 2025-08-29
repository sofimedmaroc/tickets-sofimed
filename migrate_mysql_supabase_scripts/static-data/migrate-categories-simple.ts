import { createSupabaseClient } from '../utils/database-connections'

// Define the new categories based on your requirements
const NEW_CATEGORIES = [
  { name: 'Odoo/Open', description: 'Odoo and Open Source related issues' },
  { name: 'Office 365', description: 'Microsoft Office 365 related issues' },
  { name: 'Support IT', description: 'General IT support issues' },
  { name: 'Autre', description: 'Other miscellaneous issues' }
]

export async function migrateCategoriesSimple() {
  console.log('🚀 Starting simple categories migration...')
  
  try {
    const supabase = createSupabaseClient()
    
    console.log('📝 Note: This script assumes the categories table already exists')
    console.log('📝 If you haven\'t created it yet, run the SQL in sql/create-categories-table.sql')
    
    // First, let's check if the table exists and what's in it
    console.log('🔍 Checking existing categories...')
    const { data: existingCategories, error: selectError } = await supabase
      .from('categories')
      .select('*')
    
    if (selectError) {
      console.error('❌ Error checking existing categories:', selectError)
      console.log('📝 This might mean the table doesn\'t exist or there are permission issues')
      return false
    }
    
    console.log(`📊 Found ${existingCategories?.length || 0} existing categories`)
    
    // Insert new categories only
    console.log('📝 Inserting new categories...')
    
    for (const category of NEW_CATEGORIES) {
      console.log(`🔄 Inserting category: ${category.name}`)
      
      const { data, error: insertError } = await supabase
        .from('categories')
        .upsert({
          name: category.name,
          description: category.description,
          is_active: true
        }, {
          onConflict: 'name'
        })
        .select()
      
      if (insertError) {
        console.error(`❌ Error inserting category ${category.name}:`, insertError)
        console.error(`   Error details:`, JSON.stringify(insertError, null, 2))
      } else {
        console.log(`✅ Category "${category.name}" inserted/updated successfully`)
        if (data && data.length > 0) {
          console.log(`   ID: ${data[0].id}`)
        }
      }
    }
    
    // Verify the migration
    console.log('🔍 Verifying migration...')
    
    const { data: categories, error: verifyError } = await supabase
      .from('categories')
      .select('*')
      .order('name')
    
    if (verifyError) {
      console.error('❌ Error verifying categories:', verifyError)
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
  migrateCategoriesSimple()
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
