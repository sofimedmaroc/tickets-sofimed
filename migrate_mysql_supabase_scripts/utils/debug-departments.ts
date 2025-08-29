import { createMySQLConnection, createSupabaseClient } from './database-connections'

async function debugDepartments() {
  console.log('🔍 Debugging departments migration...')
  
  try {
    // Test 1: Check MySQL connection and data
    console.log('1️⃣ Testing MySQL connection and data...')
    const mysqlConn = await createMySQLConnection()
    
    const [mysqlDepartments] = await mysqlConn.execute(
      'SELECT id, nom_departement, created_at, updated_at FROM departement ORDER BY id LIMIT 5'
    ) as [any[], any]
    
    console.log(`✅ MySQL connection successful`)
    console.log(`📊 Found ${mysqlDepartments.length} departments in MySQL (showing first 5):`)
    mysqlDepartments.forEach((dept: any) => {
      console.log(`   - ID: ${dept.id}, Name: ${dept.nom_departement}`)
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
    
    // Test 3: Check if departments table exists
    console.log('3️⃣ Checking if departments table exists...')
    const { data: departments, error: tableError } = await supabase
      .from('departments')
      .select('*')
      .limit(1)
    
    if (tableError) {
      console.error('❌ departments table error:', tableError)
      console.log('📝 The table might not exist or there are permission issues')
      console.log('📝 Run the SQL in _db/06_departments_subsidiaries.sql first')
      return
    }
    console.log('✅ departments table exists and is accessible')
    
    // Test 4: Check current departments
    console.log('4️⃣ Current departments in Supabase:')
    const { data: allDepartments, error: selectError } = await supabase
      .from('departments')
      .select('*')
      .order('name')
    
    if (selectError) {
      console.error('❌ Select error:', selectError)
    } else {
      console.log(`📊 Found ${allDepartments.length} departments in Supabase:`)
      allDepartments.forEach(dept => {
        console.log(`   - ${dept.name}`)
      })
    }
    
    // Test 5: Try to insert a test department
    console.log('5️⃣ Testing department insertion...')
    const testDepartment = {
      name: 'TEST_DEPARTMENT'
    }
    
    const { data: insertData, error: insertError } = await supabase
      .from('departments')
      .insert(testDepartment)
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
        .from('departments')
        .delete()
        .eq('name', 'TEST_DEPARTMENT')
      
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
  debugDepartments()
    .then(() => {
      console.log('🎉 Departments debug completed!')
      process.exit(0)
    })
    .catch(error => {
      console.error('💥 Departments debug failed:', error)
      process.exit(1)
    })
}

export { debugDepartments }
