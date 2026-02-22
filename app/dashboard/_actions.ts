'use server'

import { createClient } from '@/utils/supabase/server'
import { supabaseAdmin } from '@/lib/supabase-admin'
import { unstable_noStore as noStore } from 'next/cache'
import { cache } from 'react'

// Cached function to get current user profile
export const getCurrentUserProfile = cache(async () => {
  // Opt out of Next.js data cache so role changes are always reflected immediately
  noStore()

  try {
    const supabase = await createClient()

    // Get current user via cookie-based auth
    const { data: { user }, error: userError } = await supabase.auth.getUser()

    if (userError || !user) {
      console.error('Error getting user:', userError)
      return null
    }

    // Use supabaseAdmin to bypass RLS and always fetch the correct role
    const { data: profile, error: profileError } = await supabaseAdmin
      .from('profiles')
      .select('*')
      .eq('id', user.id)
      .single()

    if (profileError) {
      console.error('Error fetching user profile:', profileError)
      return null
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