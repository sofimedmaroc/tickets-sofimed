import { createMySQLConnection, createSupabaseClient } from '../utils/database-connections'

// MySQL societes table structure:
// id, name, logo, logo_min, created_at, updated_at

// Supabase subsidiaries table structure:
// id, name, image, created_at, updated_at

export async function migrateSubsidiaries() {
  console.log('🚀 Starting subsidiaries migration...')
  
  try {
    const mysqlConn = await createMySQLConnection()
    const supabase = createSupabaseClient()
    
    // Step 1: Fetch subsidiaries from MySQL
    console.log('📥 Fetching subsidiaries from MySQL...')
    const [mysqlSubsidiaries] = await mysqlConn.execute(
      'SELECT id, name, logo, logo_min, created_at, updated_at FROM societes ORDER BY id'
    ) as [any[], any]
    
    console.log(`📊 Found ${mysqlSubsidiaries.length} subsidiaries in MySQL`)
    
    if (mysqlSubsidiaries.length === 0) {
      console.log('⚠️  No subsidiaries found in MySQL')
      await mysqlConn.end()
      return true
    }
    
    // Step 2: Map MySQL data to Supabase structure
    console.log('🔄 Mapping data structure...')
    
    const mappedSubsidiaries = mysqlSubsidiaries.map((sub: any) => {
      // Determine which logo to use (prefer logo_min if available, fallback to logo)
      let imageUrl = null
      if (sub.logo_min && sub.logo_min !== 'NULL') {
        imageUrl = sub.logo_min
      } else if (sub.logo && sub.logo !== 'NULL') {
        imageUrl = sub.logo
      }
      
      return {
        // Keep original ID for reference, but let Supabase generate new UUID
        mysql_id: sub.id,
        name: sub.name,
        image: imageUrl,
        created_at: sub.created_at,
        updated_at: sub.updated_at
      }
    })
    
    console.log('📝 Mapped subsidiaries:')
    mappedSubsidiaries.forEach(sub => {
      console.log(`  - ${sub.name} ${sub.image ? `(${sub.image})` : '(no logo)'}`)
    })
    
    // Step 3: Insert into Supabase
    console.log('📤 Inserting subsidiaries into Supabase...')
    
    let successCount = 0
    let errorCount = 0
    
    for (const subsidiary of mappedSubsidiaries) {
      try {
        const { data, error } = await supabase
          .from('subsidiaries')
          .upsert({
            name: subsidiary.name,
            image: subsidiary.image
          }, {
            onConflict: 'name'
          })
          .select()
        
        if (error) {
          console.error(`❌ Error inserting subsidiary "${subsidiary.name}":`, error)
          errorCount++
        } else {
          console.log(`✅ Subsidiary "${subsidiary.name}" inserted/updated successfully`)
          if (data && data.length > 0) {
            console.log(`   Supabase ID: ${data[0].id}`)
            if (subsidiary.image) {
              console.log(`   Logo: ${subsidiary.image}`)
            }
          }
          successCount++
        }
      } catch (error) {
        console.error(`❌ Exception inserting subsidiary "${subsidiary.name}":`, error)
        errorCount++
      }
    }
    
    // Step 4: Verify migration
    console.log('🔍 Verifying migration...')
    
    const { data: supabaseSubsidiaries, error: verifyError } = await supabase
      .from('subsidiaries')
      .select('*')
      .order('name')
    
    if (verifyError) {
      console.error('❌ Error verifying subsidiaries:', verifyError)
    } else {
      console.log('📊 Migration Results:')
      console.log(`✅ Successfully migrated: ${successCount} subsidiaries`)
      console.log(`❌ Failed: ${errorCount} subsidiaries`)
      console.log(`📊 Total in Supabase: ${supabaseSubsidiaries.length} subsidiaries`)
      
      console.log('📋 Subsidiaries in Supabase:')
      supabaseSubsidiaries.forEach(sub => {
        console.log(`  - ${sub.name} ${sub.image ? `(${sub.image})` : '(no logo)'}`)
      })
    }
    
    await mysqlConn.end()
    
    console.log('✅ Subsidiaries migration completed!')
    return true
    
  } catch (error) {
    console.error('❌ Subsidiaries migration failed:', error)
    return false
  }
}

// Run the migration if this file is executed directly
if (require.main === module) {
  migrateSubsidiaries()
    .then(success => {
      if (success) {
        console.log('🎉 Subsidiaries migration completed!')
        process.exit(0)
      } else {
        console.log('💥 Subsidiaries migration failed!')
        process.exit(1)
      }
    })
    .catch(error => {
      console.error('💥 Unexpected error:', error)
      process.exit(1)
    })
}
