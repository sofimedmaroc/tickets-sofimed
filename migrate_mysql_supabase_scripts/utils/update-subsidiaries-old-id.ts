import { createMySQLConnection, createSupabaseClient } from './database-connections'

async function updateSubsidiariesOldId() {
  console.log('🔄 Updating subsidiaries with old MySQL IDs...')
  
  try {
    const mysqlConn = await createMySQLConnection()
    const supabase = createSupabaseClient()
    
    // Step 1: Get subsidiaries from MySQL
    console.log('📥 Fetching subsidiaries from MySQL...')
    const [mysqlSubsidiaries] = await mysqlConn.execute(
      'SELECT id, name FROM societes ORDER BY id'
    ) as [any[], any]
    
    console.log(`📊 Found ${mysqlSubsidiaries.length} subsidiaries in MySQL:`)
    mysqlSubsidiaries.forEach((sub: any) => {
      console.log(`   - MySQL ID: ${sub.id}, Name: ${sub.name}`)
    })
    
    // Step 2: Get subsidiaries from Supabase
    console.log('📥 Fetching subsidiaries from Supabase...')
    const { data: supabaseSubsidiaries, error: supabaseError } = await supabase
      .from('subsidiaries')
      .select('id, name')
    
    if (supabaseError) {
      console.error('❌ Error fetching Supabase subsidiaries:', supabaseError)
      await mysqlConn.end()
      return false
    }
    
    console.log(`📊 Found ${supabaseSubsidiaries.length} subsidiaries in Supabase:`)
    supabaseSubsidiaries.forEach((sub: any) => {
      console.log(`   - Supabase ID: ${sub.id}, Name: ${sub.name}`)
    })
    
    // Step 3: Update subsidiaries with old_id
    console.log('🔄 Updating subsidiaries with old MySQL IDs...')
    
    let successCount = 0
    let errorCount = 0
    
    for (const mysqlSub of mysqlSubsidiaries) {
      // Find matching subsidiary in Supabase by name
      const matchingSupabaseSub = supabaseSubsidiaries.find(
        (supabaseSub: any) => supabaseSub.name === mysqlSub.name
      )
      
      if (matchingSupabaseSub) {
        try {
          const { error } = await supabase
            .from('subsidiaries')
            .update({ old_id: mysqlSub.id })
            .eq('id', matchingSupabaseSub.id)
          
          if (error) {
            console.error(`❌ Error updating subsidiary "${mysqlSub.name}":`, error)
            errorCount++
          } else {
            console.log(`✅ Updated subsidiary "${mysqlSub.name}" with old_id: ${mysqlSub.id}`)
            successCount++
          }
        } catch (error) {
          console.error(`❌ Exception updating subsidiary "${mysqlSub.name}":`, error)
          errorCount++
        }
      } else {
        console.warn(`⚠️  No matching subsidiary found for "${mysqlSub.name}"`)
        errorCount++
      }
    }
    
    // Step 4: Verify updates
    console.log('🔍 Verifying updates...')
    const { data: updatedSubsidiaries, error: verifyError } = await supabase
      .from('subsidiaries')
      .select('id, name, old_id')
      .order('name')
    
    if (verifyError) {
      console.error('❌ Error verifying subsidiaries:', verifyError)
    } else {
      console.log('📊 Update Results:')
      console.log(`✅ Successfully updated: ${successCount} subsidiaries`)
      console.log(`❌ Failed: ${errorCount} subsidiaries`)
      
      console.log('📋 Subsidiaries with old_id:')
      updatedSubsidiaries.forEach(sub => {
        console.log(`   - ${sub.name} (old_id: ${sub.old_id || 'NULL'})`)
      })
    }
    
    await mysqlConn.end()
    
    console.log('✅ Subsidiaries old_id update completed!')
    return true
    
  } catch (error) {
    console.error('❌ Subsidiaries old_id update failed:', error)
    return false
  }
}

// Run the update if this file is executed directly
if (require.main === module) {
  updateSubsidiariesOldId()
    .then(success => {
      if (success) {
        console.log('🎉 Subsidiaries old_id update completed!')
        process.exit(0)
      } else {
        console.log('💥 Subsidiaries old_id update failed!')
        process.exit(1)
      }
    })
    .catch(error => {
      console.error('💥 Unexpected error:', error)
      process.exit(1)
    })
}

export { updateSubsidiariesOldId }
