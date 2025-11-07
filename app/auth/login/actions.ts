'use server'

import { revalidatePath } from 'next/cache'
import { redirect } from 'next/navigation'
import { createClient } from '@/utils/supabase/server'

export async function login(formData: FormData) {
  const supabase = await createClient()

  const credentials = {
    email: formData.get('email') as string,
    password: formData.get('password') as string,
  }

  const { data: authData, error } = await supabase.auth.signInWithPassword(credentials)

  if (error) {
    console.error('Login error:', error)
    return { error: 'Identifiants de connexion invalides' }
  }

  const userId = authData.user?.id

  if (!userId) {
    console.error('Login error: missing user id after auth')
    await supabase.auth.signOut()
    return { error: 'Impossible de vérifier votre compte' }
  }

  const { data: profile, error: profileError } = await supabase
    .from('profiles')
    .select('is_active')
    .eq('id', userId)
    .single()

  if (profileError) {
    console.error('Erreur lors de la récupération du profil:', profileError)
    await supabase.auth.signOut()
    return { error: 'Impossible de vérifier votre compte' }
  }

  if (!profile?.is_active) {
    console.warn(`Connexion refusée pour utilisateur désactivé: ${userId}`)
    await supabase.auth.signOut()
    return { error: 'Votre compte est désactivé. Merci de contacter un administrateur.' }
  }

  revalidatePath('/', 'layout')
  
  return { success: true, message: 'Bienvenue de nouveau !', shouldRedirect: true }
}

export async function signup(formData: FormData) {
  const supabase = await createClient()

  // type-casting here for convenience
  // in practice, you should validate your inputs
  const data = {
    email: formData.get('email') as string,
    password: formData.get('password') as string,
  }

  const { error } = await supabase.auth.signUp(data)

  if (error) {
    console.error('Signup error:', error)
    redirect('/auth/login?error=Could not create account')
  }

  revalidatePath('/', 'layout')
  redirect('/auth/login?message=Check your email to continue sign in process')
}