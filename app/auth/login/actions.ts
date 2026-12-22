'use server'

import { revalidatePath } from 'next/cache'
import { createClient } from '@/utils/supabase/server'
import { supabaseAdmin } from '@/lib/supabase-admin'
import { isProfessionalEmail } from '@/lib/registration-email'

export async function signup(formData: FormData) {
  const name = String(formData.get('full_name') || '').trim()
  const email = String(formData.get('email') || '').trim().toLowerCase()
  const password = formData.get('password')
  const confirmation = formData.get('confirm_password')

  if (name.length < 3 || name.length > 200) return { error: 'Veuillez saisir votre nom complet.' }
  if (!isProfessionalEmail(email)) {
    return { error: 'Veuillez utiliser une adresse professionnelle autorisée.' }
  }
  if (typeof password !== 'string' || password.length < 8) return { error: 'Le mot de passe doit contenir au moins 8 caractères.' }
  if (password !== confirmation) return { error: 'Les mots de passe ne correspondent pas.' }

  const { data: ready, error: readyError } = await supabaseAdmin.rpc('registration_validation_ready')
  if (readyError || !ready) {
    console.error('Registration migration unavailable:', readyError)
    return { error: 'Les inscriptions ne sont pas encore disponibles. Contactez un administrateur.' }
  }

  const { data, error } = await supabaseAdmin.auth.admin.createUser({
    email, password, email_confirm: false, user_metadata: { full_name: name },
  })
  if (error) {
    if (error.code === 'email_exists' || error.code === 'user_already_exists') {
      return { success: true, message: 'Si cette adresse peut être inscrite, votre demande sera examinée.' }
    }
    console.error('Signup error:', error)
    return { error: 'Impossible de créer la demande. Veuillez réessayer.' }
  }
  const { data: profile, error: profileError } = await supabaseAdmin
    .from('profiles').select('account_status, is_active').eq('id', data.user.id).single()
  const { data: authData, error: authError } = await supabaseAdmin.auth.admin.getUserById(data.user.id)
  const user = authData.user
  const ban = user && 'banned_until' in user ? user.banned_until : null
  const bannedUntil = typeof ban === 'string' ? Date.parse(ban) : NaN
  if (profileError || authError || !user || profile?.account_status !== 'pending' || profile.is_active ||
      !Number.isFinite(bannedUntil) || bannedUntil <= Date.now() || user.email_confirmed_at) {
    console.error('Registration security verification failed:', profileError || authError)
    const { error: banError } = await supabaseAdmin.auth.admin.updateUserById(data.user.id, { ban_duration: '876000h' })
    if (banError) console.error('Unable to block incomplete registration:', banError)
    return { error: 'Impossible de vérifier la demande. Contactez un administrateur.' }
  }
  return { success: true, message: 'Votre demande est en attente de validation par un administrateur.' }
}

export async function login(formData: FormData) {
  const supabase = await createClient()

  const credentials = {
    email: formData.get('email') as string,
    password: formData.get('password') as string,
  }

  const { data: authData, error } = await supabase.auth.signInWithPassword(credentials)

  if (error) {
    // AuthError properties are not enumerable, so logging the object itself can
    // produce `{}` and hide the upstream status (for example, a gateway 504).
    console.error('Login error:', {
      name: error.name,
      message: error.message,
      status: error.status,
      code: error.code,
    })
    if (error.status !== undefined && error.status >= 500) {
      return { error: 'Le service de connexion est temporairement indisponible. Veuillez réessayer dans quelques instants.' }
    }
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
