import { createMySQLConnection, createSupabaseClient } from '../utils/database-connections'

// MySQL dept table structure:
// id, nom_departement, created_at, updated_at

// Supabase departments table structure:
// id, name, created_at, updated_at

export async function migrateDepartments() {
  console.log('🚀 Starting departments migration...')
  
  try {
    const mysqlConn = await createMySQLConnection()
    const supabase = createSupabaseClient()
    
    // Step 1: Fetch departments from MySQL
    console.log('📥 Fetching departments from MySQL...')
    const [mysqlDepartments] = await mysqlConn.execute(
      'SELECT id, nom_departement, created_at, updated_at FROM departement ORDER BY id'
    ) as [any[], any]
    
    console.log(`📊 Found ${mysqlDepartments.length} departments in MySQL`)
    
    if (mysqlDepartments.length === 0) {
      console.log('⚠️  No departments found in MySQL')
      await mysqlConn.end()
      return true
    }
    
    // Step 2: Map MySQL data to Supabase structure
    console.log('🔄 Mapping data structure...')
    
    const mappedDepartments = mysqlDepartments.map((dept: any) => {
      return {
        // Keep original ID for reference, but let Supabase generate new UUID
        mysql_id: dept.id,
        name: dept.nom_departement,
        created_at: dept.created_at,
        updated_at: dept.updated_at
      }
    })
    
    console.log('📝 Mapped departments:')
    mappedDepartments.forEach(dept => {
      console.log(`  - ${dept.name}`)
    })
    
    // Step 3: Insert into Supabase
    console.log('📤 Inserting departments into Supabase...')
    
    let successCount = 0
    let errorCount = 0
    
    for (const department of mappedDepartments) {
      try {
        const { data, error } = await supabase
          .from('departments')
          .upsert({
            name: department.name
          }, {
            onConflict: 'name'
          })
          .select()
        
        if (error) {
          console.error(`❌ Error inserting department "${department.name}":`, error)
          errorCount++
        } else {
          console.log(`✅ Department "${department.name}" inserted/updated successfully`)
          if (data && data.length > 0) {
            console.log(`   Supabase ID: ${data[0].id}`)
          }
          successCount++
        }
      } catch (error) {
        console.error(`❌ Exception inserting department "${department.name}":`, error)
        errorCount++
      }
    }
    
    // Step 4: Verify migration
    console.log('🔍 Verifying migration...')
    
    const { data: supabaseDepartments, error: verifyError } = await supabase
      .from('departments')
      .select('*')
      .order('name')
    
    if (verifyError) {
      console.error('❌ Error verifying departments:', verifyError)
    } else {
      console.log('📊 Migration Results:')
      console.log(`✅ Successfully migrated: ${successCount} departments`)
      console.log(`❌ Failed: ${errorCount} departments`)
      console.log(`📊 Total in Supabase: ${supabaseDepartments.length} departments`)
      
      console.log('📋 Departments in Supabase:')
      supabaseDepartments.forEach(dept => {
        console.log(`  - ${dept.name}`)
      })
    }
    
    await mysqlConn.end()
    
    console.log('✅ Departments migration completed!')
    return true
    
  } catch (error) {
    console.error('❌ Departments migration failed:', error)
    return false
  }
}

// Run the migration if this file is executed directly
if (require.main === module) {
  migrateDepartments()
    .then(success => {
      if (success) {
        console.log('🎉 Departments migration completed!')
        process.exit(0)
      } else {
        console.log('💥 Departments migration failed!')
        process.exit(1)
      }
    })
    .catch(error => {
      console.error('💥 Unexpected error:', error)
      process.exit(1)
    })
}
