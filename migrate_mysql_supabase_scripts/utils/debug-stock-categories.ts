import { createMySQLConnection, createSupabaseClient } from './database-connections'

async function debugStockCategories() {
  console.log('🔍 Debugging stock categories migration...')
  
  try {
    // Test 1: Check MySQL connection and data
    console.log('1️⃣ Testing MySQL connection and data...')
    const mysqlConn = await createMySQLConnection()
    
    const [mysqlCategories] = await mysqlConn.execute(
      'SELECT id, nom_categorie, type, created_at, updated_at FROM category_stock ORDER BY id LIMIT 5'
    ) as [any[], any]
    
    console.log(`✅ MySQL connection successful`)
    console.log(`📊 Found ${mysqlCategories.length} categories in MySQL (showing first 5):`)
    mysqlCategories.forEach((cat: any) => {
      console.log(`   - ID: ${cat.id}, Name: ${cat.nom_categorie}, Type: ${cat.type}`)
    })
    
    await mysqlConn.end()
    
    // Test 2: Check Supabase connection
    console.log('2️⃣ Testing Supabase connection...')
    const supabase = createSupabaseClient()
    
    const { data: testData, error: testError } = await supabase
      .from('profiles')
      .select('count')
      .limit(1)
    
    if (testError) {
      console.error('❌ Supabase connection failed:', testError)
      return
    }
    console.log('✅ Supabase connection successful')
    
    // Test 3: Check if stock_categories table exists
    console.log('3️⃣ Checking if stock_categories table exists...')
    const { data: categories, error: tableError } = await supabase
      .from('stock_categories')
      .select('*')
      .limit(1)
    
    if (tableError) {
      console.error('❌ stock_categories table error:', tableError)
      console.log('📝 The table might not exist or there are permission issues')
      console.log('📝 Run the SQL in sql/create-stock-categories-table.sql first')
      return
    }
    console.log('✅ stock_categories table exists and is accessible')
    
    // Test 4: Check current stock categories
    console.log('4️⃣ Current stock categories in Supabase:')
    const { data: allCategories, error: selectError } = await supabase
      .from('stock_categories')
      .select('*')
      .order('name')
    
    if (selectError) {
      console.error('❌ Select error:', selectError)
    } else {
      console.log(`📊 Found ${allCategories.length} categories in Supabase:`)
      allCategories.forEach(cat => {
        console.log(`   - ${cat.name} (${cat.icon}) - ${cat.is_active ? 'active' : 'inactive'}`)
      })
    }
    
    // Test 5: Try to insert a test category
    console.log('5️⃣ Testing stock category insertion...')
    const testCategory = {
      name: 'TEST_STOCK_CATEGORY',
      description: 'Test category for debugging',
      icon: '📦',
      is_active: true
    }
    
    const { data: insertData, error: insertError } = await supabase
      .from('stock_categories')
      .insert(testCategory)
      .select()
    
    if (insertError) {
      console.error('❌ Insert test failed:', insertError)
      console.error('   Error details:', JSON.stringify(insertError, null, 2))
    } else {
      console.log('✅ Insert test successful')
      console.log('   Inserted:', insertData)
      
      // Clean up test data
      console.log('6️⃣ Cleaning up test data...')
      const { error: deleteError } = await supabase
        .from('stock_categories')
        .delete()
        .eq('name', 'TEST_STOCK_CATEGORY')
      
      if (deleteError) {
        console.error('❌ Cleanup failed:', deleteError)
      } else {
        console.log('✅ Test data cleaned up')
      }
    }
    
  } catch (error) {
    console.error('💥 Unexpected error:', error)
  }
}

// Run the debug if this file is executed directly
if (require.main === module) {
  debugStockCategories()
    .then(() => {
      console.log('🎉 Stock categories debug completed!')
      process.exit(0)
    })
    .catch(error => {
      console.error('💥 Stock categories debug failed:', error)
      process.exit(1)
    })
}

export { debugStockCategories }
