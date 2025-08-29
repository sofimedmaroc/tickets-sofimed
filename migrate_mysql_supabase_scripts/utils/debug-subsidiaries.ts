import { createMySQLConnection, createSupabaseClient } from './database-connections'

async function debugSubsidiaries() {
  console.log('🔍 Debugging subsidiaries migration...')
  
  try {
    // Test 1: Check MySQL connection and data
    console.log('1️⃣ Testing MySQL connection and data...')
    const mysqlConn = await createMySQLConnection()
    
    const [mysqlSubsidiaries] = await mysqlConn.execute(
      'SELECT id, name, logo, logo_min, created_at, updated_at FROM societes ORDER BY id LIMIT 5'
    ) as [any[], any]
    
    console.log(`✅ MySQL connection successful`)
    console.log(`📊 Found ${mysqlSubsidiaries.length} subsidiaries in MySQL (showing first 5):`)
    mysqlSubsidiaries.forEach((sub: any) => {
      console.log(`   - ID: ${sub.id}, Name: ${sub.name}`)
      console.log(`     Logo: ${sub.logo || 'NULL'}, Logo_min: ${sub.logo_min || 'NULL'}`)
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
    
    // Test 3: Check if subsidiaries table exists
    console.log('3️⃣ Checking if subsidiaries table exists...')
    const { data: subsidiaries, error: tableError } = await supabase
      .from('subsidiaries')
      .select('*')
      .limit(1)
    
    if (tableError) {
      console.error('❌ subsidiaries table error:', tableError)
      console.log('📝 The table might not exist or there are permission issues')
      console.log('📝 Run the SQL in _db/06_departments_subsidiaries.sql first')
      return
    }
    console.log('✅ subsidiaries table exists and is accessible')
    
    // Test 4: Check current subsidiaries
    console.log('4️⃣ Current subsidiaries in Supabase:')
    const { data: allSubsidiaries, error: selectError } = await supabase
      .from('subsidiaries')
      .select('*')
      .order('name')
    
    if (selectError) {
      console.error('❌ Select error:', selectError)
    } else {
      console.log(`📊 Found ${allSubsidiaries.length} subsidiaries in Supabase:`)
      allSubsidiaries.forEach(sub => {
        console.log(`   - ${sub.name} ${sub.image ? `(${sub.image})` : '(no logo)'}`)
      })
    }
    
    // Test 5: Try to insert a test subsidiary
    console.log('5️⃣ Testing subsidiary insertion...')
    const testSubsidiary = {
      name: 'TEST_SUBSIDIARY',
      image: 'test-logo.png'
    }
    
    const { data: insertData, error: insertError } = await supabase
      .from('subsidiaries')
      .insert(testSubsidiary)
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
        .from('subsidiaries')
        .delete()
        .eq('name', 'TEST_SUBSIDIARY')
      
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
  debugSubsidiaries()
    .then(() => {
      console.log('🎉 Subsidiaries debug completed!')
      process.exit(0)
    })
    .catch(error => {
      console.error('💥 Subsidiaries debug failed:', error)
      process.exit(1)
    })
}

export { debugSubsidiaries }
