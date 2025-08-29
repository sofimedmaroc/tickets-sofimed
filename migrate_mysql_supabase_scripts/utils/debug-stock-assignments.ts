import { createSupabaseClient } from './database-connections'

async function debugStockAssignments() {
  console.log('🔍 Debugging stock assignments migration...')
  
  try {
    const supabase = createSupabaseClient()
    
    // Test 1: Check Supabase connection
    console.log('1️⃣ Testing Supabase connection...')
    const { data: testData, error: testError } = await supabase
      .from('stock_assignments')
      .select('count')
      .limit(1)
    
    if (testError) {
      console.error('❌ Supabase connection failed:', testError)
      return
    }
    console.log('✅ Supabase connection successful')
    
    // Test 2: Check if stock_assignments table exists
    console.log('2️⃣ Checking if stock_assignments table exists...')
    const { data: assignments, error: tableError } = await supabase
      .from('stock_assignments')
      .select('*')
      .limit(1)
    
    if (tableError) {
      console.error('❌ stock_assignments table error:', tableError)
      console.log('📝 The table might not exist or there are permission issues')
      return
    }
    console.log('✅ stock_assignments table exists and is accessible')
    
    // Test 3: Check stock models with old_user_id
    console.log('3️⃣ Checking stock models with user assignments...')
    const { data: stockModels, error: stockError } = await supabase
      .from('stock_models')
      .select('*')
      .not('old_user_id', 'is', null)
      .order('name')
      .limit(5)
    
    if (stockError) {
      console.error('❌ Stock models select error:', stockError)
    } else {
      console.log(`📊 Found ${stockModels.length} stock models with user assignments (showing first 5):`)
      stockModels.forEach(stock => {
        console.log(`   - ${stock.name} (${stock.brand} ${stock.model})`)
        console.log(`     old_user_id: ${stock.old_user_id}`)
        console.log(`     specifications:`, stock.specifications)
      })
    }
    
    // Test 4: Check profiles with old_id
    console.log('4️⃣ Checking profiles with old_id...')
    const { data: profiles, error: profileError } = await supabase
      .from('profiles')
      .select('id, old_id, full_name, email, department, subsidiary')
      .not('old_id', 'is', null)
      .order('full_name')
      .limit(5)
    
    if (profileError) {
      console.error('❌ Profiles select error:', profileError)
    } else {
      console.log(`📊 Found ${profiles.length} profiles with old_id (showing first 5):`)
      profiles.forEach(profile => {
        console.log(`   - ${profile.full_name} (${profile.email})`)
        console.log(`     old_id: ${profile.old_id}, department: ${profile.department}, subsidiary: ${profile.subsidiary}`)
      })
    }
    
    // Test 5: Test user mapping
    console.log('5️⃣ Testing user mapping...')
    if (stockModels && profiles) {
      const userMappingById = new Map<number, any>()
      
      profiles.forEach(profile => {
        if (profile.old_id) {
          userMappingById.set(profile.old_id, profile)
        }
      })
      
      console.log(`📋 User mapping created: ${userMappingById.size} mappings`)
      
      // Test mapping for first stock model
      if (stockModels.length > 0) {
        const firstStock = stockModels[0]
        const userProfile = userMappingById.get(firstStock.old_user_id)
        
        if (userProfile) {
          console.log(`✅ Mapping test successful: Stock "${firstStock.name}" -> User "${userProfile.full_name}"`)
        } else {
          console.warn(`⚠️  No user mapping found for stock "${firstStock.name}" (old_user_id: ${firstStock.old_user_id})`)
        }
      }
    }
    
    // Test 6: Test assignment creation
    console.log('6️⃣ Testing assignment creation...')
    
    if (stockModels && profiles && stockModels.length > 0 && profiles.length > 0) {
      const testStock = stockModels[0]
      const userMappingById = new Map<number, any>()
      
      profiles.forEach(profile => {
        if (profile.old_id) {
          userMappingById.set(profile.old_id, profile)
        }
      })
      
      const userProfile = userMappingById.get(testStock.old_user_id)
      
      if (userProfile) {
        const specs = testStock.specifications || {}
        
        const testAssignment = {
          stock_model_id: testStock.id,
          user_id: userProfile.id,
          serial_number: specs.serial_number || null,
          imei_1: specs.imei_1 || null,
          imei_2: specs.imei_2 || null,
          ip_address: specs.ip_address || null,
          condition: 'good',
          status: 'assigned',
          assigned_date: new Date().toISOString().split('T')[0],
          returned_date: null,
          notes: 'Test assignment',
          department: userProfile.department || null,
          subsidiary: userProfile.subsidiary || null
        }
        
        console.log('📝 Test assignment data:')
        console.log(`   Stock: ${testStock.name}`)
        console.log(`   User: ${userProfile.full_name}`)
        console.log(`   Serial: ${testAssignment.serial_number || 'N/A'}`)
        console.log(`   IMEI: ${testAssignment.imei_1 || 'N/A'}`)
        console.log(`   IP: ${testAssignment.ip_address || 'N/A'}`)
        
        // Note: We won't actually create the test assignment to avoid duplicates
        console.log('✅ Assignment creation test data prepared (not actually created)')
      }
    }
    
    // Test 7: Check current assignments
    console.log('7️⃣ Current assignments in Supabase:')
    const { data: allAssignments, error: assignmentError } = await supabase
      .from('stock_assignments')
      .select(`
        *,
        stock_models:stock_model_id(name, brand, model),
        profiles:user_id(full_name, email)
      `)
      .order('created_at')
    
    if (assignmentError) {
      console.error('❌ Assignments select error:', assignmentError)
    } else {
      console.log(`📊 Found ${allAssignments.length} assignments in Supabase:`)
      allAssignments.slice(0, 3).forEach(assignment => {
        const stockModel = assignment.stock_models as any
        const profile = assignment.profiles as any
        console.log(`   - ${assignment.assignment_number}: ${stockModel?.name} -> ${profile?.full_name}`)
        console.log(`     Serial: ${assignment.serial_number || 'N/A'}, IMEI: ${assignment.imei_1 || 'N/A'}`)
      })
    }
    
  } catch (error) {
    console.error('💥 Unexpected error:', error)
  }
}

// Run the debug if this file is executed directly
if (require.main === module) {
  debugStockAssignments()
    .then(() => {
      console.log('🎉 Stock assignments debug completed!')
      process.exit(0)
    })
    .catch(error => {
      console.error('💥 Stock assignments debug failed:', error)
      process.exit(1)
    })
}

export { debugStockAssignments }
