'use server'

import { createClient } from '@/utils/supabase/server'
import { cache } from 'react'

// Cached function to get current user profile
export const getCurrentUserProfile = cache(async () => {
  try {
    const supabase = await createClient()
    
    // Get current user
    const { data: { user }, error: userError } = await supabase.auth.getUser()
    
    if (userError || !user) {
      console.error('Error getting user:', userError)
      return null
    }

    // Get user profile from profiles table
    const { data: profile, error: profileError } = await supabase
      .from('profiles')
      .select('*')
      .eq('id', user.id)
      .single()

    if (profileError) {
      console.error('Error fetching user profile:', profileError)
      // Return basic user data if profile doesn't exist
      return {
        id: user.id,
        email: user.email || '',
        full_name: user.user_metadata?.full_name || user.email?.split('@')[0] || 'User',
        avatar_url: user.user_metadata?.avatar_url || null,
        created_at: user.created_at,
        updated_at: new Date().toISOString()
      }
    }

    return profile
  } catch (error) {
    console.error('Exception in getCurrentUserProfile:', error)
    return null
  }
})

// // Helper function to get user display name
// export  async function getUserDisplayName(profile: any): Promise<string> {
//   if (!profile) return 'User'
  
//   return profile.full_name || 
//          profile.name || 
//          profile.email?.split('@')[0] || 
//          'User'
// }

// // Helper function to get user initials
// export async function getUserInitials(profile: any): Promise<string> {
//   if (!profile) return 'U'
  
//   const name = getUserDisplayName(profile)
//   const parts = name.split(' ')
  
//   if (parts.length >= 2) {
//     return (parts[0][0] + parts[1][0]).toUpperCase()
//   }
  
//   return name.substring(0, 2).toUpperCase()
// }