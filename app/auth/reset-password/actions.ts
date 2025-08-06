'use server'

import { revalidatePath } from 'next/cache'
import { redirect } from 'next/navigation'
import { createClient } from '@/utils/supabase/server'

export async function requestPasswordReset(formData: FormData) {
  const supabase = await createClient()

  const email = formData.get('email') as string

  if (!email) {
    redirect('/auth/login?error=Email is required')
  }

  const { error } = await supabase.auth.resetPasswordForEmail(email, {
    redirectTo: `${process.env.NEXT_PUBLIC_SITE_URL || 'http://localhost:3000'}/auth/confirm`,
  })

  if (error) {
    console.error('Password reset request error:', error)
    redirect('/auth/login?error=Could not send reset email. Please try again.')
  }

  redirect('/auth/login?message=Check your email for password reset instructions')
}

export async function updatePassword(formData: FormData) {
  const supabase = await createClient()

  const password = formData.get('password') as string
  const confirmPassword = formData.get('confirmPassword') as string

  if (!password || !confirmPassword) {
    redirect('/auth/reset-password?step=update&error=All fields are required')
  }

  if (password !== confirmPassword) {
    redirect('/auth/reset-password?step=update&error=Passwords do not match')
  }

  if (password.length < 6) {
    redirect('/auth/reset-password?step=update&error=Password must be at least 6 characters')
  }

  const { error } = await supabase.auth.updateUser({
    password: password
  })

  if (error) {
    console.error('Password update error:', error)
    redirect('/auth/reset-password?step=update&error=Could not update password. Please try again.')
  }

  revalidatePath('/', 'layout')
  redirect('/auth/login?message=Password updated successfully. You can now sign in with your new password.')
}