import { type EmailOtpType } from '@supabase/supabase-js'
import { type NextRequest } from 'next/server'
import { createClient } from '@/utils/supabase/server'
import { redirect } from 'next/navigation'

export async function GET(request: NextRequest) {
  const { searchParams } = new URL(request.url)
  const token_hash = searchParams.get('token_hash')
  const token = searchParams.get('token') // New format
  const type = searchParams.get('type') as EmailOtpType | null
  const next = searchParams.get('next') ?? '/dashboard'

  // Handle both token formats
  const authToken = token_hash || token
  console.log(authToken, type)
  console.log(token_hash, token)

  if (authToken && type) {
    const supabase = await createClient()

    let error = null

    if (token_hash) {
      // Old format: use verifyOtp with token_hash
      console.log('verifying token_hash')
      const result = await supabase.auth.verifyOtp({
        type,
        token_hash,
      })
      error = result.error
    } else if (token && type === 'recovery') {
      // New format for password recovery
      console.log('verifying token')
      
      if (token.startsWith('pkce_')) {
        // PKCE token - try verifyOtp with token as token_hash
        console.log('Using PKCE token with verifyOtp')
        const result = await supabase.auth.verifyOtp({
          type: 'recovery',
          token_hash: token,
        })
        error = result.error
      } else {
        // Regular token - use exchangeCodeForSession
        console.log('Using regular token with exchangeCodeForSession')
        const result = await supabase.auth.exchangeCodeForSession(token)
        error = result.error
      }
      
      console.log('error', error)
    }

    if (!error) {
      console.log('no error')
      // Handle different verification types
      if (type === 'recovery') {
        console.log('redirecting to reset password')
        // Password reset verification - redirect to password update form
        redirect('/auth/reset-password?step=update')
      } else {
        // Email confirmation - redirect to specified URL or dashboard
        console.log('redirecting to dashboard')
        redirect(next)
      }
    }
  }

  // redirect the user to an error page with some instructions
  console.log('❌ Token verification failed, redirecting to login with error')
  redirect('/auth/login?error=Could not verify email or reset token. The link may have expired or already been used.')
}