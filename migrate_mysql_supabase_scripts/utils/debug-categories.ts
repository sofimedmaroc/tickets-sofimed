import { createSupabaseClient } from './database-connections'

async function debugCategories() {
  console.log('🔍 Debugging categories table...')
  
  try {
    const supabase = createSupabaseClient()
    
    // Test 1: Check if we can connect to Supabase
    console.log('1️⃣ Testing Supabase connection...')
    const { data: testData, error: testError } = await supabase
      .from('profiles')
      .select('count')
      .limit(1)
    
    if (testError) {
      console.error('❌ Supabase connection failed:', testError)
      return
    }
    console.log('✅ Supabase connection successful')
    
    // Test 2: Check if categories table exists
    console.log('2️⃣ Checking if categories table exists...')
    const { data: categories, error: tableError } = await supabase
      .from('categories')
      .select('*')
      .limit(1)
    
    if (tableError) {
      console.error('❌ Categories table error:', tableError)
      console.log('📝 The table might not exist or there are permission issues')
      console.log('📝 Run the SQL in sql/create-categories-table-simple.sql first')
      return
    }
    console.log('✅ Categories table exists and is accessible')
    
    // Test 3: Try to insert a test category
    console.log('3️⃣ Testing category insertion...')
    const testCategory = {
      name: 'TEST_CATEGORY',
      description: 'Test category for debugging',
      is_active: true
    }
    
    const { data: insertData, error: insertError } = await supabase
      .from('categories')
      .insert(testCategory)
      .select()
    
    if (insertError) {
      console.error('❌ Insert test failed:', insertError)
      console.error('   Error details:', JSON.stringify(insertError, null, 2))
    } else {
      console.log('✅ Insert test successful')
      console.log('   Inserted:', insertData)
      
      // Clean up test data
      console.log('4️⃣ Cleaning up test data...')
      const { error: deleteError } = await supabase
        .from('categories')
        .delete()
        .eq('name', 'TEST_CATEGORY')
      
      if (deleteError) {
        console.error('❌ Cleanup failed:', deleteError)
      } else {
        console.log('✅ Test data cleaned up')
      }
    }
    
    // Test 4: Check current categories
    console.log('5️⃣ Current categories in table:')
    const { data: allCategories, error: selectError } = await supabase
      .from('categories')
      .select('*')
      .order('name')
    
    if (selectError) {
      console.error('❌ Select error:', selectError)
    } else {
      console.log(`📊 Found ${allCategories.length} categories:`)
      allCategories.forEach(cat => {
        console.log(`   - ${cat.name} (${cat.is_active ? 'active' : 'inactive'})`)
      })
    }
    
  } catch (error) {
    console.error('💥 Unexpected error:', error)
  }
}

// Run the debug if this file is executed directly
if (require.main === module) {
  debugCategories()
    .then(() => {
      console.log('🎉 Debug completed!')
      process.exit(0)
    })
    .catch(error => {
      console.error('💥 Debug failed:', error)
      process.exit(1)
    })
}

export { debugCategories }
