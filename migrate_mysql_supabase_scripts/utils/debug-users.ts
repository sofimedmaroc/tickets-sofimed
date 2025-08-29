import { createMySQLConnection, createSupabaseClient } from './database-connections'

async function debugUsers() {
  console.log('🔍 Debugging users migration...')
  
  try {
    // Test 1: Check MySQL connection and user data
    console.log('1️⃣ Testing MySQL connection and user data...')
    const mysqlConn = await createMySQLConnection()
    
    const [mysqlUsers] = await mysqlConn.execute(
      `SELECT 
        id, name, email, phone, email_verified_at, password, remember_token,
        created_at, updated_at, id_societe
      FROM users 
      ORDER BY id LIMIT 5`
    ) as [any[], any]
    
    console.log(`✅ MySQL connection successful`)
    console.log(`📊 Found ${mysqlUsers.length} users in MySQL (showing first 5):`)
    mysqlUsers.forEach((user: any) => {
      console.log(`   - ID: ${user.id}, Name: ${user.name}`)
      console.log(`     Email: ${user.email}, Phone: ${user.phone}`)
      console.log(`     Subsidiary ID: ${user.id_societe}`)
    })
    
    // Test 1.5: Check MySQL subsidiaries
    console.log('1.5️⃣ Testing MySQL subsidiaries...')
    const [mysqlSubsidiaries] = await mysqlConn.execute(
      'SELECT id, name FROM societes ORDER BY id LIMIT 5'
    ) as [any[], any]
    
    console.log(`📊 Found ${mysqlSubsidiaries.length} subsidiaries in MySQL (showing first 5):`)
    mysqlSubsidiaries.forEach((sub: any) => {
      console.log(`   - ID: ${sub.id}, Name: ${sub.name}`)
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
    
    // Test 3: Check if profiles table exists
    console.log('3️⃣ Checking if profiles table exists...')
    const { data: profiles, error: tableError } = await supabase
      .from('profiles')
      .select('*')
      .limit(1)
    
    if (tableError) {
      console.error('❌ profiles table error:', tableError)
      console.log('📝 The table might not exist or there are permission issues')
      return
    }
    console.log('✅ profiles table exists and is accessible')
    
    // Test 4: Check current profiles
    console.log('4️⃣ Current profiles in Supabase:')
    const { data: allProfiles, error: selectError } = await supabase
      .from('profiles')
      .select('*')
      .order('full_name')
    
    if (selectError) {
      console.error('❌ Select error:', selectError)
    } else {
      console.log(`📊 Found ${allProfiles.length} profiles in Supabase:`)
      allProfiles.forEach(profile => {
        console.log(`   - ${profile.full_name} (${profile.email}) - ${profile.subsidiary}`)
      })
    }
    
    // Test 5: Check subsidiaries
    console.log('5️⃣ Current subsidiaries in Supabase:')
    const { data: subsidiaries, error: subsidiaryError } = await supabase
      .from('subsidiaries')
      .select('*')
      .order('name')
    
    if (subsidiaryError) {
      console.error('❌ Subsidiary select error:', subsidiaryError)
    } else {
      console.log(`📊 Found ${subsidiaries.length} subsidiaries in Supabase:`)
      subsidiaries.forEach(sub => {
        console.log(`   - ${sub.name} (old_id: ${sub.old_id || 'NULL'})`)
      })
    }
    
    // Test 6: Test auth admin capabilities
    console.log('6️⃣ Testing Supabase Auth admin capabilities...')
    
    try {
      // Test creating a temporary auth user
      const testEmail = `test-${Date.now()}@example.com`
      const { data: authData, error: authError } = await supabase.auth.admin.createUser({
        email: testEmail,
        password: 'TestPass123!',
        user_metadata: {
          full_name: 'Test User',
          subsidiary: 'Test Subsidiary',
          role: 'user'
        },
        email_confirm: true
      })
      
      if (authError) {
        console.error('❌ Auth admin test failed:', authError)
        console.log('📝 Make sure your service role has auth admin permissions')
      } else {
        console.log('✅ Auth admin capabilities working')
        console.log(`   Created test user: ${authData.user.id}`)
        
        // Clean up test user
        console.log('7️⃣ Cleaning up test auth user...')
        const { error: deleteError } = await supabase.auth.admin.deleteUser(authData.user.id)
        
        if (deleteError) {
          console.error('❌ Cleanup failed:', deleteError)
        } else {
          console.log('✅ Test auth user cleaned up')
        }
      }
    } catch (authError) {
      console.error('❌ Auth admin test exception:', authError)
    }
    
    // Test 7: Test profile creation
    console.log('8️⃣ Testing profile creation...')
    
    try {
      // Create a test profile
      const testProfile = {
        id: '00000000-0000-0000-0000-000000000000', // Dummy UUID
        email: 'test-profile@example.com',
        full_name: 'Test Profile',
        subsidiary: subsidiaries?.[0]?.name || 'Test Subsidiary',
        department: null,
        role: 'user',
        is_active: true
      }
      
      const { error: profileError } = await supabase
        .from('profiles')
        .insert(testProfile)
      
      if (profileError) {
        console.error('❌ Profile creation test failed:', profileError)
      } else {
        console.log('✅ Profile creation working')
        
        // Clean up test profile
        console.log('9️⃣ Cleaning up test profile...')
        const { error: deleteError } = await supabase
          .from('profiles')
          .delete()
          .eq('email', 'test-profile@example.com')
        
        if (deleteError) {
          console.error('❌ Profile cleanup failed:', deleteError)
        } else {
          console.log('✅ Test profile cleaned up')
        }
      }
    } catch (profileError) {
      console.error('❌ Profile creation test exception:', profileError)
    }
    
    // Test 8: Check subsidiary mapping
    console.log('🔟 Testing subsidiary mapping...')
    
    const subsidiariesWithOldId = subsidiaries?.filter(sub => sub.old_id) || []
    console.log(`📊 Subsidiaries with old_id: ${subsidiariesWithOldId.length}`)
    
    if (subsidiariesWithOldId.length > 0) {
      console.log('📋 Subsidiary mapping:')
      subsidiariesWithOldId.forEach(sub => {
        console.log(`   - MySQL ID ${sub.old_id} -> Supabase "${sub.name}"`)
      })
    } else {
      console.warn('⚠️  No subsidiaries have old_id - run update-subsidiaries-old-id first')
    }
    
  } catch (error) {
    console.error('💥 Unexpected error:', error)
  }
}

// Run the debug if this file is executed directly
if (require.main === module) {
  debugUsers()
    .then(() => {
      console.log('🎉 Users debug completed!')
      process.exit(0)
    })
    .catch(error => {
      console.error('💥 Users debug failed:', error)
      process.exit(1)
    })
}

export { debugUsers }
