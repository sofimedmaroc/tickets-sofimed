import { createSupabaseClient } from '../utils/database-connections'

// Supabase stock_models table structure:
// id, model_number, old_id, old_user_id, name, description, characteristics, 
// category_id, brand, model, specifications, purchase_price, sell_price, 
// is_active, notes, created_at, updated_at

// Supabase stock_assignments table structure:
// id, assignment_number, stock_model_id, user_id, serial_number, imei_1, imei_2,
// ip_address, condition, status, assigned_date, returned_date, notes,
// department, subsidiary, created_at, updated_at

export async function migrateStockAssignments() {
  console.log('🚀 Starting stock assignments migration...')
  
  try {
    const supabase = createSupabaseClient()
    
    // Step 1: Fetch stock models with old_user_id
    console.log('📥 Fetching stock models with user assignments...')
    const { data: stockModels, error: stockError } = await supabase
      .from('stock_models')
      .select('*')
      .not('old_user_id', 'is', null)
      .order('name')
    
    if (stockError) {
      console.error('❌ Error fetching stock models:', stockError)
      return false
    }
    
    console.log(`📊 Found ${stockModels.length} stock models with user assignments`)
    
    if (stockModels.length === 0) {
      console.log('⚠️  No stock models with user assignments found')
      return true
    }
    
    // Step 2: Get user mapping (old_id to UUID)
    console.log('🔄 Getting user mapping...')
    const { data: profiles, error: profileError } = await supabase
      .from('profiles')
      .select('id, old_id, department, subsidiary')
      .not('old_id', 'is', null)
    
    if (profileError) {
      console.error('❌ Error fetching profiles:', profileError)
      return false
    }
    
    // Create user mapping using old_id
    const userMappingById = new Map<number, any>()
    
    profiles.forEach(profile => {
      if (profile.old_id) {
        userMappingById.set(profile.old_id, profile)
      }
    })
    
    console.log(`📋 Found ${profiles.length} profiles in Supabase`)
    console.log(`📋 Profiles with old_id: ${userMappingById.size}`)
    
    // Step 3: Map stock models to assignments
    console.log('🔄 Mapping stock models to assignments...')
    
    const assignmentsToCreate = stockModels
      .map((stockModel: any) => {
        // Get user profile using old_user_id
        const userProfile = userMappingById.get(stockModel.old_user_id)
        
        if (!userProfile) {
          console.warn(`⚠️  No user profile found for old_user_id ${stockModel.old_user_id} (stock: ${stockModel.name})`)
          return null
        }
        
        // Extract specifications from JSONB
        const specs = stockModel.specifications || {}
        
        // Determine condition from specs or use default
        let condition = 'good' // default
        if (specs.condition) {
          // Map French condition values to English
          const conditionValue = specs.condition.toLowerCase()
          if (conditionValue === 'neuf') condition = 'new'
          else if (conditionValue === 'excellent') condition = 'excellent'
          else if (conditionValue === 'bon') condition = 'good'
          else if (conditionValue === 'moyen') condition = 'fair'
          else if (conditionValue === 'mauvais') condition = 'poor'
          else condition = 'good' // fallback
        } else if (stockModel.characteristics) {
          // Try to extract condition from characteristics
          const charLower = stockModel.characteristics.toLowerCase()
          if (charLower.includes('neuf')) condition = 'new'
          else if (charLower.includes('excellent')) condition = 'excellent'
          else if (charLower.includes('bon')) condition = 'good'
          else if (charLower.includes('moyen')) condition = 'fair'
          else if (charLower.includes('mauvais')) condition = 'poor'
        }
        
        return {
          stock_model_id: stockModel.id,
          user_id: userProfile.id,
          serial_number: specs.serial_number || null,
          imei_1: specs.imei_1 || null,
          imei_2: specs.imei_2 || null,
          ip_address: specs.ip_address || null,
          condition: condition,
          status: 'assigned',
          assigned_date: stockModel.created_at ? new Date(stockModel.created_at).toISOString().split('T')[0] : new Date().toISOString().split('T')[0],
          returned_date: null,
          notes: stockModel.notes || null,
          department: userProfile.department || null,
          subsidiary: userProfile.subsidiary || null,
          created_at: stockModel.created_at,
          updated_at: stockModel.updated_at
        }
      })
      .filter((assignment): assignment is NonNullable<typeof assignment> => assignment !== null) // Remove null entries with proper typing
    
    console.log(`📝 Mapped ${assignmentsToCreate.length} assignments to create`)
    
    // Step 4: Create assignments
    console.log('📤 Creating stock assignments...')
    
    let successCount = 0
    let errorCount = 0
    
    for (const assignment of assignmentsToCreate) {
      try {
        const { data, error } = await supabase
          .from('stock_assignments')
          .insert(assignment)
          .select()
        
        if (error) {
          console.error(`❌ Error creating assignment for stock model ${assignment.stock_model_id}:`, error)
          errorCount++
        } else {
          console.log(`✅ Assignment created for stock model ${assignment.stock_model_id}`)
          if (data && data.length > 0) {
            console.log(`   Assignment Number: ${data[0].assignment_number}`)
            console.log(`   User: ${assignment.user_id}`)
            console.log(`   Serial: ${assignment.serial_number || 'N/A'}`)
          }
          successCount++
        }
      } catch (error) {
        console.error(`❌ Exception creating assignment for stock model ${assignment.stock_model_id}:`, error)
        errorCount++
      }
    }
    
    // Step 5: Verify migration
    console.log('🔍 Verifying migration...')
    
    const { data: allAssignments, error: verifyError } = await supabase
      .from('stock_assignments')
      .select(`
        *,
        stock_models:stock_model_id(name, brand, model),
        profiles:user_id(full_name, email)
      `)
      .order('created_at')
    
    if (verifyError) {
      console.error('❌ Error verifying assignments:', verifyError)
    } else {
      console.log('📊 Migration Results:')
      console.log(`✅ Successfully created: ${successCount} assignments`)
      console.log(`❌ Failed: ${errorCount} assignments`)
      console.log(`📊 Total assignments in Supabase: ${allAssignments.length}`)
      
      console.log('📋 Sample assignments:')
      allAssignments.slice(0, 5).forEach(assignment => {
        const stockModel = assignment.stock_models as any
        const profile = assignment.profiles as any
        console.log(`  - ${assignment.assignment_number}: ${stockModel?.name} -> ${profile?.full_name}`)
        console.log(`    Serial: ${assignment.serial_number || 'N/A'}, IMEI: ${assignment.imei_1 || 'N/A'}`)
      })
    }
    
    console.log('✅ Stock assignments migration completed!')
    return true
    
  } catch (error) {
    console.error('❌ Stock assignments migration failed:', error)
    return false
  }
}

// Run the migration if this file is executed directly
if (require.main === module) {
  migrateStockAssignments()
    .then(success => {
      if (success) {
        console.log('🎉 Stock assignments migration completed!')
        process.exit(0)
      } else {
        console.log('💥 Stock assignments migration failed!')
        process.exit(1)
      }
    })
    .catch(error => {
      console.error('💥 Unexpected error:', error)
      process.exit(1)
    })
}
