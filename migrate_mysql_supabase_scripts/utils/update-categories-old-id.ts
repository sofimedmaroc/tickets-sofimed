import { createMySQLConnection, createSupabaseClient } from './database-connections'

async function updateCategoriesOldId() {
  console.log('🔄 Updating categories with old MySQL IDs...')
  
  try {
    const mysqlConn = await createMySQLConnection()
    const supabase = createSupabaseClient()
    
    // Step 1: Get categories from MySQL
    console.log('📥 Fetching categories from MySQL...')
    const [mysqlCategories] = await mysqlConn.execute(
      'SELECT id, nom_categorie FROM category_stock ORDER BY id'
    ) as [any[], any]
    
    console.log(`📊 Found ${mysqlCategories.length} categories in MySQL:`)
    mysqlCategories.forEach((cat: any) => {
      console.log(`   - MySQL ID: ${cat.id}, Name: ${cat.nom_categorie}`)
    })
    
    // Step 2: Get categories from Supabase
    console.log('📥 Fetching categories from Supabase...')
    const { data: supabaseCategories, error: supabaseError } = await supabase
      .from('stock_categories')
      .select('id, name')
    
    if (supabaseError) {
      console.error('❌ Error fetching Supabase categories:', supabaseError)
      await mysqlConn.end()
      return false
    }
    
    console.log(`📊 Found ${supabaseCategories.length} categories in Supabase:`)
    supabaseCategories.forEach((cat: any) => {
      console.log(`   - Supabase ID: ${cat.id}, Name: ${cat.name}`)
    })
    
    // Step 3: Update categories with old_id
    console.log('🔄 Updating categories with old MySQL IDs...')
    
    let successCount = 0
    let errorCount = 0
    
    for (const mysqlCat of mysqlCategories) {
      // Find matching category in Supabase by name
      const matchingSupabaseCat = supabaseCategories.find(
        (supabaseCat: any) => supabaseCat.name === mysqlCat.nom_categorie
      )
      
      if (matchingSupabaseCat) {
        try {
          const { error } = await supabase
            .from('stock_categories')
            .update({ old_id: mysqlCat.id })
            .eq('id', matchingSupabaseCat.id)
          
          if (error) {
            console.error(`❌ Error updating category "${mysqlCat.nom_categorie}":`, error)
            errorCount++
          } else {
            console.log(`✅ Updated category "${mysqlCat.nom_categorie}" with old_id: ${mysqlCat.id}`)
            successCount++
          }
        } catch (error) {
          console.error(`❌ Exception updating category "${mysqlCat.nom_categorie}":`, error)
          errorCount++
        }
      } else {
        console.warn(`⚠️  No matching category found for "${mysqlCat.nom_categorie}"`)
        errorCount++
      }
    }
    
    // Step 4: Verify updates
    console.log('🔍 Verifying updates...')
    const { data: updatedCategories, error: verifyError } = await supabase
      .from('stock_categories')
      .select('id, name, old_id')
      .order('name')
    
    if (verifyError) {
      console.error('❌ Error verifying categories:', verifyError)
    } else {
      console.log('📊 Update Results:')
      console.log(`✅ Successfully updated: ${successCount} categories`)
      console.log(`❌ Failed: ${errorCount} categories`)
      
      console.log('📋 Categories with old_id:')
      updatedCategories.forEach(cat => {
        console.log(`   - ${cat.name} (old_id: ${cat.old_id || 'NULL'})`)
      })
    }
    
    await mysqlConn.end()
    
    console.log('✅ Categories old_id update completed!')
    return true
    
  } catch (error) {
    console.error('❌ Categories old_id update failed:', error)
    return false
  }
}

// Run the update if this file is executed directly
if (require.main === module) {
  updateCategoriesOldId()
    .then(success => {
      if (success) {
        console.log('🎉 Categories old_id update completed!')
        process.exit(0)
      } else {
        console.log('💥 Categories old_id update failed!')
        process.exit(1)
      }
    })
    .catch(error => {
      console.error('💥 Unexpected error:', error)
      process.exit(1)
    })
}

export { updateCategoriesOldId }
