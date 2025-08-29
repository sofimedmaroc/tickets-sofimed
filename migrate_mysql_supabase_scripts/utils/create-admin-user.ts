import { createSupabaseClient } from './database-connections'

async function createAdminUser() {
  console.log('🚀 Creating admin user...')
  
  try {
    const supabase = createSupabaseClient()
    
    // Check if admin user already exists
    console.log('🔍 Checking if admin user already exists...')
    const { data: existingUser, error: checkError } = await supabase
      .from('profiles')
      .select('*')
      .eq('email', 'admin@admin.com')
      .single()
    
    if (existingUser) {
      console.log('⚠️  Admin user already exists!')
      console.log('📊 Existing admin user details:')
      console.log(`   Name: ${existingUser.full_name}`)
      console.log(`   Email: ${existingUser.email}`)
      console.log(`   Role: ${existingUser.role}`)
      console.log(`   Active: ${existingUser.is_active}`)
      
      // Update the existing user to admin role if needed
      if (existingUser.role !== 'admin') {
        console.log('🔄 Updating existing user to admin role...')
        const { error: updateError } = await supabase
          .from('profiles')
          .update({ 
            role: 'admin',
            is_active: true,
            updated_at: new Date().toISOString()
          })
          .eq('email', 'admin@admin.com')
        
        if (updateError) {
          console.error('❌ Error updating user role:', updateError)
        } else {
          console.log('✅ User role updated to admin')
        }
      }
      
      console.log('🎉 Admin user is ready!')
      console.log('📧 Login credentials:')
      console.log(`   Email: admin@admin.com`)
      console.log(`   Password: AdminPass123! (or your existing password)`)
      return true
    }
    
    // Admin user data
    const adminData = {
      email: 'admin@admin.com',
      password: 'AdminPass123!', // You can change this
      user_metadata: {
        full_name: 'System Administrator',
        subsidiary: 'SOFIMED MAROC', // Default subsidiary
        role: 'admin',
        old_id: 999999 // High number to avoid conflicts
      },
      email_confirm: true,
      email_change_confirm: false
    }
    
    // Step 1: Create Supabase Auth user (trigger will create profile automatically)
    console.log('🔐 Creating auth user for admin...')
    const { data: authData, error: authError } = await supabase.auth.admin.createUser(adminData)
    
    if (authError) {
      console.error('❌ Error creating auth user:', authError)
      return false
    }
    
    console.log('✅ Auth user created successfully')
    console.log(`   User ID: ${authData.user.id}`)
    console.log(`   Email: ${authData.user.email}`)
    
    // Step 2: Wait a moment for the trigger to create the profile
    console.log('⏳ Waiting for profile trigger to create profile...')
    await new Promise(resolve => setTimeout(resolve, 2000))
    
    // Step 3: Update the profile with admin details
    console.log('👤 Updating admin profile details...')
    const { error: updateError } = await supabase
      .from('profiles')
      .update({
        full_name: 'System Administrator',
        phone_number: '+212-6-12345678', // Random Moroccan phone
        subsidiary: 'SOFIMED MAROC',
        department: 'IT',
        job_title: 'System Administrator',
        role: 'admin',
        is_active: true,
        old_id: 999999,
        updated_at: new Date().toISOString()
      })
      .eq('email', 'admin@admin.com')
    
    if (updateError) {
      console.error('❌ Error updating profile:', updateError)
      // Don't delete the auth user - profile might still be created by trigger
    } else {
      console.log('✅ Admin profile updated successfully')
    }
    
    // Step 4: Verify the user was created
    console.log('🔍 Verifying admin user...')
    const { data: verifyData, error: verifyError } = await supabase
      .from('profiles')
      .select('*')
      .eq('email', 'admin@admin.com')
      .single()
    
    if (verifyError) {
      console.error('❌ Error verifying admin user:', verifyError)
    } else {
      console.log('📊 Admin user details:')
      console.log(`   Name: ${verifyData.full_name}`)
      console.log(`   Email: ${verifyData.email}`)
      console.log(`   Role: ${verifyData.role}`)
      console.log(`   Subsidiary: ${verifyData.subsidiary}`)
      console.log(`   Department: ${verifyData.department}`)
      console.log(`   Phone: ${verifyData.phone_number}`)
      console.log(`   Active: ${verifyData.is_active}`)
    }
    
    console.log('🎉 Admin user created successfully!')
    console.log('📧 Login credentials:')
    console.log(`   Email: admin@admin.com`)
    console.log(`   Password: AdminPass123!`)
    console.log('⚠️  Please change the password after first login!')
    
    return true
    
  } catch (error) {
    console.error('❌ Error creating admin user:', error)
    return false
  }
}

// Run the script if this file is executed directly
if (require.main === module) {
  createAdminUser()
    .then(success => {
      if (success) {
        console.log('🎉 Admin user creation completed!')
        process.exit(0)
      } else {
        console.log('💥 Admin user creation failed!')
        process.exit(1)
      }
    })
    .catch(error => {
      console.error('💥 Unexpected error:', error)
      process.exit(1)
    })
}

export { createAdminUser }
