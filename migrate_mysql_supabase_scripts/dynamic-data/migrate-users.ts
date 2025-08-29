import { createMySQLConnection, createSupabaseClient } from '../utils/database-connections'

// MySQL users table structure:
// id, name, email, phone, email_verified_at, password, remember_token, 
// created_at, updated_at, id_societe

// Supabase profiles table structure:
// id, email, full_name, avatar_url, employee_id, department, subsidiary, 
// job_title, phone_number, role, is_active, created_at, updated_at

export async function migrateUsers() {
  console.log('🚀 Starting users migration...')
  
  try {
    const mysqlConn = await createMySQLConnection()
    const supabase = createSupabaseClient()
    
    // Step 1: Fetch users from MySQL
    console.log('📥 Fetching users from MySQL...')
    const [mysqlUsers] = await mysqlConn.execute(
      `SELECT 
        id, name, email, phone, email_verified_at, password, remember_token,
        created_at, updated_at, id_societe
      FROM users 
      ORDER BY id`
    ) as [any[], any]
    
    console.log(`📊 Found ${mysqlUsers.length} users in MySQL`)
    
    if (mysqlUsers.length === 0) {
      console.log('⚠️  No users found in MySQL')
      await mysqlConn.end()
      return true
    }
    
    // Step 2: Get subsidiary mapping (MySQL ID to Supabase name)
    console.log('🔄 Getting subsidiary mapping...')
    const { data: subsidiaries, error: subsidiaryError } = await supabase
      .from('subsidiaries')
      .select('id, name, old_id')
    
    if (subsidiaryError) {
      console.error('❌ Error fetching subsidiaries:', subsidiaryError)
      await mysqlConn.end()
      return false
    }
    
    // Create subsidiary mapping using old_id
    const subsidiaryMappingById = new Map<number, string>()
    
    subsidiaries.forEach(sub => {
      if (sub.old_id) {
        subsidiaryMappingById.set(sub.old_id, sub.name)
      }
    })
    
    console.log(`📋 Found ${subsidiaries.length} subsidiaries in Supabase`)
    console.log(`📋 Subsidiaries with old_id: ${subsidiaryMappingById.size}`)
    
    // Step 3: Map MySQL data to Supabase structure
    console.log('🔄 Mapping data structure...')
    
    const mappedUsers = mysqlUsers.map((user: any) => {
      // Get subsidiary name using old_id mapping
      const subsidiaryName = subsidiaryMappingById.get(user.id_societe)
      
      if (!subsidiaryName) {
        console.warn(`⚠️  No subsidiary mapping found for MySQL subsidiary ID ${user.id_societe}`)
      }
      
      return {
        old_id: user.id,
        name: user.name,
        email: user.email,
        phone: user.phone,
        email_verified_at: user.email_verified_at,
        password: user.password,
        created_at: user.created_at,
        updated_at: user.updated_at,
        mysql_subsidiary_id: user.id_societe,
        subsidiary_name: subsidiaryName
      }
    })
    
    console.log('📝 Mapped users:')
    mappedUsers.forEach(user => {
      console.log(`  - ${user.name} (${user.email}) - Subsidiary: ${user.subsidiary_name || 'Unknown'}`)
    })
    
    // Step 4: Migrate users to Supabase Auth and Profiles
    console.log('📤 Migrating users to Supabase...')
    
    let successCount = 0
    let errorCount = 0
    let authSuccessCount = 0
    let profileSuccessCount = 0
    
    for (const user of mappedUsers) {
      try {
        // Skip if no subsidiary mapping
        if (!user.subsidiary_name) {
          console.warn(`⚠️  Skipping user "${user.name}" - no subsidiary mapping`)
          errorCount++
          continue
        }
        
        // Step 4a: Create Supabase Auth user
        console.log(`🔐 Creating auth user for "${user.name}"...`)
        
        const authUserData = {
          email: user.email,
          password: 'TempPass123!', // Temporary password - user will reset
          user_metadata: {
            full_name: user.name,
            subsidiary: user.subsidiary_name,
            role: 'user', // Default role
            old_id: user.old_id
          },
          email_confirm: user.email_verified_at ? true : false,
          email_change_confirm: false
        }
        
        const { data: authData, error: authError } = await supabase.auth.admin.createUser(authUserData)
        
        if (authError) {
          console.error(`❌ Error creating auth user for "${user.name}":`, authError)
          errorCount++
          continue
        }
        
        console.log(`✅ Auth user created for "${user.name}"`)
        authSuccessCount++
        
                 // Step 4b: Create profile record
         console.log(`👤 Creating profile for "${user.name}"...`)
         
         // Check if profile already exists
         const { data: existingProfile, error: checkError } = await supabase
           .from('profiles')
           .select('id')
           .eq('email', user.email)
           .single()
         
         if (existingProfile) {
           console.log(`⚠️  Profile already exists for "${user.name}" - updating instead`)
           
                       // Update existing profile
            const { error: updateError } = await supabase
              .from('profiles')
              .update({
                full_name: user.name,
                phone_number: user.phone,
                subsidiary: user.subsidiary_name,
                department: null, // Made nullable for migration
                job_title: null,
                role: 'user',
                is_active: true,
                old_id: user.old_id, // Store original MySQL ID
                updated_at: user.updated_at
              })
              .eq('email', user.email)
           
           if (updateError) {
             console.error(`❌ Error updating profile for "${user.name}":`, updateError)
             // Try to clean up auth user if profile update fails
             try {
               await supabase.auth.admin.deleteUser(authData.user.id)
               console.log(`🧹 Cleaned up auth user for "${user.name}" after profile update failure`)
             } catch (cleanupError) {
               console.error(`❌ Error cleaning up auth user for "${user.name}":`, cleanupError)
             }
             errorCount++
             continue
           }
           
           console.log(`✅ Profile updated for "${user.name}"`)
         } else {
                       // Create new profile
            const profileData = {
              id: authData.user.id,
              email: user.email,
              full_name: user.name,
              phone_number: user.phone,
              subsidiary: user.subsidiary_name,
              department: null, // Made nullable for migration
              job_title: null,
              role: 'user',
              is_active: true,
              old_id: user.old_id, // Store original MySQL ID
              created_at: user.created_at,
              updated_at: user.updated_at
            }
           
           const { error: profileError } = await supabase
             .from('profiles')
             .insert(profileData)
           
           if (profileError) {
             console.error(`❌ Error creating profile for "${user.name}":`, profileError)
             // Try to clean up auth user if profile creation fails
             try {
               await supabase.auth.admin.deleteUser(authData.user.id)
               console.log(`🧹 Cleaned up auth user for "${user.name}" after profile failure`)
             } catch (cleanupError) {
               console.error(`❌ Error cleaning up auth user for "${user.name}":`, cleanupError)
             }
             errorCount++
             continue
           }
           
           console.log(`✅ Profile created for "${user.name}"`)
                  }
         
         profileSuccessCount++
        
        // Step 4c: Send password reset email
        console.log(`📧 Sending password reset for "${user.name}"...`)
        
        try {
          const { error: resetError } = await supabase.auth.admin.generateLink({
            type: 'recovery',
            email: user.email,
            options: {
              redirectTo: `${process.env.NEXT_PUBLIC_SITE_URL || 'http://localhost:3000'}/auth/reset-password`
            }
          })
          
          if (resetError) {
            console.warn(`⚠️  Could not send password reset for "${user.name}":`, resetError)
          } else {
            console.log(`✅ Password reset email sent to "${user.name}"`)
          }
        } catch (resetError) {
          console.warn(`⚠️  Exception sending password reset for "${user.name}":`, resetError)
        }
        
        successCount++
        
      } catch (error) {
        console.error(`❌ Exception migrating user "${user.name}":`, error)
        errorCount++
      }
    }
    
    // Step 5: Verify migration
    console.log('🔍 Verifying migration...')
    
    const { data: supabaseProfiles, error: verifyError } = await supabase
      .from('profiles')
      .select('*')
      .order('full_name')
    
    if (verifyError) {
      console.error('❌ Error verifying profiles:', verifyError)
    } else {
      console.log('📊 Migration Results:')
      console.log(`✅ Successfully migrated: ${successCount} users`)
      console.log(`✅ Auth users created: ${authSuccessCount}`)
      console.log(`✅ Profiles created: ${profileSuccessCount}`)
      console.log(`❌ Failed: ${errorCount} users`)
      console.log(`📊 Total profiles in Supabase: ${supabaseProfiles.length}`)
      
      console.log('📋 Users in Supabase:')
      supabaseProfiles.forEach(profile => {
        console.log(`  - ${profile.full_name} (${profile.email}) - ${profile.subsidiary}`)
      })
    }
    
    await mysqlConn.end()
    
    console.log('✅ Users migration completed!')
    return true
    
  } catch (error) {
    console.error('❌ Users migration failed:', error)
    return false
  }
}

// Run the migration if this file is executed directly
if (require.main === module) {
  migrateUsers()
    .then(success => {
      if (success) {
        console.log('🎉 Users migration completed!')
        process.exit(0)
      } else {
        console.log('💥 Users migration failed!')
        process.exit(1)
      }
    })
    .catch(error => {
      console.error('💥 Unexpected error:', error)
      process.exit(1)
    })
}
