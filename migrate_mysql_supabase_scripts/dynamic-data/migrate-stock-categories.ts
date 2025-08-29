import { createMySQLConnection, createSupabaseClient } from '../utils/database-connections'

// MySQL category_stock table structure:
// id, nom_categorie, type, created_at, updated_at

// Supabase stock_categories table structure:
// id, name, description, icon, is_active, created_at, updated_at

export async function migrateStockCategories() {
  console.log('🚀 Starting stock categories migration...')
  
  try {
    const mysqlConn = await createMySQLConnection()
    const supabase = createSupabaseClient()
    
    // Step 1: Fetch categories from MySQL
    console.log('📥 Fetching categories from MySQL...')
    const [mysqlCategories] = await mysqlConn.execute(
      'SELECT id, nom_categorie, type, created_at, updated_at FROM category_stock ORDER BY id'
    ) as [any[], any]
    
    console.log(`📊 Found ${mysqlCategories.length} categories in MySQL`)
    
    if (mysqlCategories.length === 0) {
      console.log('⚠️  No categories found in MySQL')
      await mysqlConn.end()
      return true
    }
    
    // Step 2: Map MySQL data to Supabase structure
    console.log('🔄 Mapping data structure...')
    
    const mappedCategories = mysqlCategories.map((cat: any) => {
      // Map type to appropriate icon
      const getIconForType = (type: string) => {
        switch (type) {
          case 'phone':
            return '📱'
          case 'pc':
            return '💻'
          default:
            return '📦'
        }
      }
      
      return {
        // Keep original ID for reference, but let Supabase generate new UUID
        mysql_id: cat.id,
        name: cat.nom_categorie,
        description: `Migrated from MySQL - Type: ${cat.type}`,
        icon: getIconForType(cat.type),
        is_active: true,
        created_at: cat.created_at,
        updated_at: cat.updated_at
      }
    })
    
    console.log('📝 Mapped categories:')
    mappedCategories.forEach(cat => {
      console.log(`  - ${cat.name} (${cat.icon})`)
    })
    
    // Step 3: Insert into Supabase
    console.log('📤 Inserting categories into Supabase...')
    
    let successCount = 0
    let errorCount = 0
    
    for (const category of mappedCategories) {
      try {
        const { data, error } = await supabase
          .from('stock_categories')
          .upsert({
            name: category.name,
            description: category.description,
            icon: category.icon,
            is_active: category.is_active
          }, {
            onConflict: 'name'
          })
          .select()
        
        if (error) {
          console.error(`❌ Error inserting category "${category.name}":`, error)
          errorCount++
        } else {
          console.log(`✅ Category "${category.name}" inserted/updated successfully`)
          if (data && data.length > 0) {
            console.log(`   Supabase ID: ${data[0].id}`)
          }
          successCount++
        }
      } catch (error) {
        console.error(`❌ Exception inserting category "${category.name}":`, error)
        errorCount++
      }
    }
    
    // Step 4: Verify migration
    console.log('🔍 Verifying migration...')
    
    const { data: supabaseCategories, error: verifyError } = await supabase
      .from('stock_categories')
      .select('*')
      .order('name')
    
    if (verifyError) {
      console.error('❌ Error verifying categories:', verifyError)
    } else {
      console.log('📊 Migration Results:')
      console.log(`✅ Successfully migrated: ${successCount} categories`)
      console.log(`❌ Failed: ${errorCount} categories`)
      console.log(`📊 Total in Supabase: ${supabaseCategories.length} categories`)
      
      console.log('📋 Categories in Supabase:')
      supabaseCategories.forEach(cat => {
        console.log(`  - ${cat.name} (${cat.icon}) - ${cat.is_active ? 'active' : 'inactive'}`)
      })
    }
    
    await mysqlConn.end()
    
    console.log('✅ Stock categories migration completed!')
    return true
    
  } catch (error) {
    console.error('❌ Stock categories migration failed:', error)
    return false
  }
}

// Run the migration if this file is executed directly
if (require.main === module) {
  migrateStockCategories()
    .then(success => {
      if (success) {
        console.log('🎉 Stock categories migration completed!')
        process.exit(0)
      } else {
        console.log('💥 Stock categories migration failed!')
        process.exit(1)
      }
    })
    .catch(error => {
      console.error('💥 Unexpected error:', error)
      process.exit(1)
    })
}
