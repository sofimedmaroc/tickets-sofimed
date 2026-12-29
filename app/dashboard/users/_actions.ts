"use server"

import { supabaseAdmin } from "@/lib/supabase-admin"
import { revalidatePath } from "next/cache"
import { v4 as uuidv4 } from 'uuid'
import sharp from 'sharp'
import { getCurrentUserProfile } from "@/app/dashboard/_actions"
import { isProfessionalEmail } from "@/lib/registration-email"

type ActionState = {
  error?: string
  success?: boolean
  warning?: string
  data?: any
} | null

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value)
}

/**
 * Helper function to optimize and upload user profile image
 */
async function optimizeAndUploadUserImage(
  file: File, 
  userId: string,
  supabase: any
): Promise<string | null> {
  try {
    // Validate file type
    const allowedTypes = ['image/jpeg', 'image/jpg', 'image/png', 'image/webp']
    if (!allowedTypes.includes(file.type)) {
      throw new Error('File must be a JPEG, PNG, or WebP image')
    }

    // Validate file size (max 5MB for profile images)
    const maxSize = 5 * 1024 * 1024 // 5MB
    if (file.size > maxSize) {
      throw new Error('Image must be less than 5MB')
    }

    // Validate file name
    if (!file.name || file.name.trim() === '') {
      throw new Error('Invalid file name')
    }

    // Convert File to Buffer
    const arrayBuffer = await file.arrayBuffer()
    const buffer = Buffer.from(arrayBuffer)

    // Optimize image using sharp (smaller size for profile pictures)
    const optimizedBuffer = await sharp(buffer)
      .resize(400, 400, { 
        fit: 'cover', 
        withoutEnlargement: true 
      })
      .jpeg({ 
        quality: 85,
        progressive: true 
      })
      .toBuffer()

    // Create file path (always use .jpg for optimized images)
    const fileName = `${userId}.jpg`
    const filePath = `users/${fileName}`

    // Upload optimized image to Supabase storage
    const { data, error } = await supabase.storage
      .from('assets')
      .upload(filePath, optimizedBuffer, {
        cacheControl: '3600',
        upsert: true,
        contentType: 'image/jpeg'
      })

    if (error) {
      throw error
    }

    // Get public URL
    const { data: { publicUrl } } = supabase.storage
      .from('assets')
      .getPublicUrl(filePath)

    return publicUrl
  } catch (error) {
    console.error('Error uploading user image:', error)
    return null
  }
}

export async function createUser(state: ActionState, formData: FormData): Promise<ActionState> {
  try {
    const actor = await getCurrentUserProfile()
    if (actor?.role !== "admin" || !actor.is_active) return { error: "Seul un administrateur peut créer un utilisateur." }
    // Generate a new UUID for the user
    const userId = uuidv4()
    
    // Extract form data
    const email = formData.get("email") as string
    const fullName = formData.get("full_name") as string
    const imageFile = formData.get("profile_image") as File | null
    
    // Handle image upload if provided (completely optional)
    let avatarUrl: string | null = null
    if (imageFile && imageFile.size > 0) {
      try {
        avatarUrl = await optimizeAndUploadUserImage(imageFile, userId, supabaseAdmin)
        // If upload fails, we'll just continue without the image - no error thrown
        if (!avatarUrl) {
          console.warn("Image upload failed, continuing without avatar")
        }
      } catch (imageError) {
        console.warn("Image upload error, continuing without avatar:", imageError)
        // Don't return error - just continue without the image
      }
    }

    const userData = {
      id: userId, // Use our generated UUID
      email: email,
      password: 'temp123!', // You'll want to generate this or get from form
      user_metadata: {
        full_name: fullName,
        department: formData.get("department") as string,
        subsidiary: formData.get("subsidiary") as string,
        job_title: formData.get("job_title") as string || null,
        phone_number: formData.get("phone_number") as string || null,
        role: formData.get("role") as string,
        avatar_url: avatarUrl, // This can be null
      },
      email_confirm: true,
      app_metadata: { admin_created: true },
    }

    const { data, error } = await supabaseAdmin.auth.admin.createUser(userData)

    if (error) {
      console.error("Error creating user:", error)
      return { error: error.message }
    }

    // Keep the profile details in sync with the administrator's form.
    const { data: profile, error: profileError } = await supabaseAdmin
      .from('profiles')
      .update({
        department: formData.get("department") as string,
        subsidiary: formData.get("subsidiary") as string,
        job_title: formData.get("job_title") as string || null,
        phone_number: formData.get("phone_number") as string || null,
        role: formData.get("role") as string,
        avatar_url: avatarUrl,
      })
      .eq('id', userId)
      .select('is_active')
      .single()

    if (profileError || !profile?.is_active) {
      console.error("Error updating profile after creation:", profileError)
      return { error: "Compte créé, mais son activation a échoué. Contactez un administrateur." }
    }

    const { data: authData, error: authError } = await supabaseAdmin.auth.admin.getUserById(userId)
    const user = authData.user
    const ban = user && 'banned_until' in user ? user.banned_until : null
    const bannedUntil = typeof ban === 'string' ? Date.parse(ban) : null
    if (authError || !user || (bannedUntil !== null && (!Number.isFinite(bannedUntil) || bannedUntil > Date.now()))) {
      console.error("Error checking created Auth account:", authError)
      return { error: "Compte créé, mais son activation Auth n’a pas pu être vérifiée." }
    }

    console.log("User created successfully:", data)
    revalidatePath("/dashboard/users")
    return { success: true }
    
  } catch (error) {
    console.error("Error creating user:", error)
    return { error: "Failed to create user" }
  }
}

// Simple wrapper for direct form submission
export async function createUserSimple(formData: FormData) {
  const result = await createUser(null, formData)
  revalidatePath("/dashboard/users")
  return result
}

/**
 * Send password reset email for a specific user
 */
export async function sendPasswordResetForUser(userId: string): Promise<ActionState> {
  try {
    // Get user from profiles table first
    const { data: profile, error: profileError } = await supabaseAdmin
      .from('profiles')
      .select('id, email')
      .eq('id', userId)
      .single()
    
    if (profileError || !profile) {
      console.error("Error getting user profile:", profileError)
      return { error: "User not found" }
    }

    // Send password reset email using the same method as user-facing reset
    console.log(`Sending password reset email to: ${profile.email}`)
    
    const { error } = await supabaseAdmin.auth.resetPasswordForEmail(profile.email!, {
      redirectTo: `${process.env.NEXT_PUBLIC_SITE_URL}/auth/confirm`
    })

    console.log('resetPasswordForEmail response:', { 
      hasError: !!error,
      email: profile.email,
      redirectTo: `${process.env.NEXT_PUBLIC_SITE_URL}/auth/confirm`
    })

    if (error) {
      console.error("Error sending password reset:", error)
      return { error: error.message }
    }

    console.log(`Password reset email sent to ${profile.email}`)
    revalidatePath("/dashboard/users")
    return { success: true }
    
  } catch (error) {
    console.error("Error in sendPasswordResetForUser:", error)
    return { error: "Failed to send password reset" }
  }
}

/**
 * Send password reset email for all users
 */
export async function sendPasswordResetForAllUsers(): Promise<ActionState> {
  try {
    // Get all users from profiles table
    const { data: profiles, error: profilesError } = await supabaseAdmin
      .from('profiles')
      .select('id, email, full_name')
    
    if (profilesError) {
      console.error("Error getting profiles:", profilesError)
      return { error: profilesError.message }
    }

    if (!profiles || profiles.length === 0) {
      return { error: "No users found" }
    }
    
    console.log(`Found ${profiles.length} users in profiles table`)
    
    // Send password reset emails to all users
    const resetPromises = profiles.map(async (profile: any) => {
      try {
        const { error } = await supabaseAdmin.auth.resetPasswordForEmail(profile.email!, {
          redirectTo: `${process.env.NEXT_PUBLIC_SITE_URL}/auth/confirm`
        })
        
        if (error) {
          console.error(`Error sending reset to ${profile.email}:`, error)
          return { email: profile.email, full_name: profile.full_name, success: false, error: error.message }
        }
        
        return { email: profile.email, full_name: profile.full_name, success: true }
      } catch (error) {
        console.error(`Error processing reset for ${profile.email}:`, error)
        return { email: profile.email, full_name: profile.full_name, success: false, error: "Unknown error" }
      }
    })

    const results = await Promise.all(resetPromises)
    console.log('results', results)
    const successful = results.filter(r => r.success).length
    const failed = results.filter(r => !r.success).length

    console.log(`Password reset emails sent: ${successful} successful, ${failed} failed`)
    revalidatePath("/dashboard/users")
    
    if (failed > 0) {
      return { 
        success: true, 
        data: { 
          message: `Password reset emails sent: ${successful} successful, ${failed} failed`,
          results 
        } 
      }
    }
    
    return { 
      success: true, 
      data: { 
        message: `Password reset emails sent successfully to ${successful} users`,
        results 
      } 
    }
    
  } catch (error) {
    console.error("Error in sendPasswordResetForAllUsers:", error)
    return { error: "Failed to send password reset emails" }
  }
}

/**
 * Get user details for password reset
 */
export async function getUserForPasswordReset(userId: string) {
  try {
    const { data: profile, error } = await supabaseAdmin
      .from('profiles')
      .select('id, email, full_name')
      .eq('id', userId)
      .single()
    
    if (error || !profile) {
      console.error("Error getting user profile:", error)
      return null
    }

    return {
      id: profile.id,
      email: profile.email,
      full_name: profile.full_name || 'Unknown'
    }
  } catch (error) {
    console.error("Error in getUserForPasswordReset:", error)
    return null
  }
}

/**
 * Update user information
 * Updates both Supabase Auth user metadata and the profiles table
 */
export async function updateUser(userId: string, formData: FormData): Promise<ActionState> {
  try {
    const actor = await getCurrentUserProfile()
    if (actor?.role !== "admin" || !actor.is_active) return { error: "Seul un administrateur peut modifier un utilisateur." }
    const fullName = formData.get("full_name") as string
    const department = formData.get("department") as string
    const subsidiary = formData.get("subsidiary") as string
    const jobTitle = formData.get("job_title") as string
    const phoneNumber = formData.get("phone_number") as string
    const role = formData.get("role") as string
    const isActive = formData.get("is_active") === "true"

    if (!fullName || !department || !subsidiary || !role) {
      return { error: "Full name, department, subsidiary, and role are required" }
    }
    if (isActive) {
      const { data: target, error: targetError } = await supabaseAdmin
        .from("profiles")
        .select("archived_at")
        .eq("id", userId)
        .maybeSingle()
      if (targetError || !target) {
        console.error("Error checking archived user before profile update:", targetError)
        return { error: "Impossible de vérifier le statut d’archivage de l’utilisateur." }
      }
      if (target.archived_at) {
        return { error: "Un utilisateur archivé ne peut pas être réactivé depuis la modification du profil." }
      }
    }

    // Prepare the update data for profiles table
    const updateData = {
      full_name: fullName.trim(),
      department: department.trim(),
      subsidiary: subsidiary.trim(),
      job_title: jobTitle?.trim() || null,
      phone_number: phoneNumber?.trim() || null,
      role: role as 'user' | 'agent' | 'admin' | 'manager',
      is_active: isActive,
      updated_at: new Date().toISOString()
    }

    // First, update the profiles table
    const { data: updatedProfile, error: profileError } = await supabaseAdmin
      .from('profiles')
      .update(updateData)
      .eq('id', userId)
      .eq('account_status', 'approved')
      .select()
      .single()

    if (profileError) {
      console.error("Error updating profile:", profileError)
      return { error: profileError.message }
    }

    revalidatePath("/dashboard/users")
    return { success: true, data: updatedProfile }
    
  } catch (error) {
    console.error("Error in updateUser:", error)
    return { error: "Failed to update user" }
  }
} 

/**
 * Met à jour l'état d'activation d'un utilisateur
 */
export async function setUserActiveState(userId: string, isActive: boolean): Promise<ActionState> {
  try {
    const actor = await getCurrentUserProfile()
    if (actor?.role !== "admin" || !actor.is_active) return { error: "Seul un administrateur peut modifier le statut d’un utilisateur." }
    if (isActive) {
      const { data: target, error: targetError } = await supabaseAdmin
        .from("profiles")
        .select("archived_at")
        .eq("id", userId)
        .maybeSingle()
      if (targetError || !target) {
        console.error("Error checking archived user before activation:", targetError)
        return { error: "Impossible de vérifier le statut d’archivage de l’utilisateur." }
      }
      if (target.archived_at) {
        return { error: "Un utilisateur archivé ne peut pas être réactivé depuis cette action." }
      }
    }

    const { data: updatedProfile, error: profileError } = await supabaseAdmin
      .from('profiles')
      .update({
        is_active: isActive,
        updated_at: new Date().toISOString(),
      })
      .eq('id', userId)
      .eq('account_status', 'approved')
      .select('id, email, full_name, department, subsidiary, job_title, phone_number, role, is_active, updated_at, avatar_url')
      .single()

    if (profileError || !updatedProfile) {
      console.error("Error updating profile active state:", profileError)
      return { error: profileError?.message || 'Failed to update user status' }
    }

    revalidatePath("/dashboard/users")

    return { success: true, data: updatedProfile }
  } catch (error) {
    console.error("Error in setUserActiveState:", error)
    return { error: "Failed to update user status" }
  }
}

export async function getUserArchiveContext(userId: string) {
  const actor = await getCurrentUserProfile()
  if (actor?.role !== "admin" || actor.is_active !== true) {
    throw new Error("Seul un administrateur actif peut consulter les restitutions.")
  }
  if (!userId) throw new Error("L’utilisateur demandé est invalide.")

  const { data: profile, error: profileError } = await supabaseAdmin
    .from("profiles")
    .select("id, full_name, is_active, archived_at, archive_reason")
    .eq("id", userId)
    .maybeSingle()
  if (profileError || !profile) {
    console.error("Error loading profile archive context:", profileError)
    throw new Error("Impossible de charger le dossier d’archivage de l’utilisateur.")
  }

  const { data: assignments, error: assignmentsError } = await supabaseAdmin
    .from("stock_assignments")
    .select("id, stock_model_id, equipment_id, serial_number, imei_1, imei_2, ip_address, condition, assigned_date, archive_return_status")
    .eq("user_id", userId)
    .eq("status", "assigned")
    .is("ended_at", null)
    .is("deleted_at", null)
    .order("assigned_date", { ascending: true })
  if (assignmentsError) {
    console.error("Error loading active assignments for archival:", assignmentsError)
    throw new Error("Impossible de charger les équipements affectés à l’utilisateur.")
  }

  const modelIds = [...new Set((assignments || []).map((assignment) => assignment.stock_model_id))]
  const equipmentIds = [...new Set(
    (assignments || [])
      .map((assignment) => assignment.equipment_id)
      .filter((id): id is string => Boolean(id)),
  )]

  const [modelsResult, equipmentResult] = await Promise.all([
    modelIds.length
      ? supabaseAdmin.from("stock_models").select("id, name, brand, model").in("id", modelIds)
      : Promise.resolve({ data: [], error: null }),
    equipmentIds.length
      ? supabaseAdmin
        .from("stock_equipments")
        .select("id, equipment_number, serial_number, imei_1, imei_2, ip_address, asset_condition, operational_status, presence_confirmed")
        .in("id", equipmentIds)
      : Promise.resolve({ data: [], error: null }),
  ])
  if (modelsResult.error || equipmentResult.error) {
    console.error("Error loading stock details for archival:", modelsResult.error || equipmentResult.error)
    throw new Error("Impossible de charger les détails des équipements affectés.")
  }

  const modelsById = new Map((modelsResult.data || []).map((model) => [model.id, model]))
  const equipmentById = new Map((equipmentResult.data || []).map((equipment) => [equipment.id, equipment]))

  return {
    profile,
    assignments: (assignments || []).map((assignment) => ({
      ...assignment,
      model: modelsById.get(assignment.stock_model_id) || null,
      equipment: assignment.equipment_id
        ? equipmentById.get(assignment.equipment_id) || null
        : null,
    })),
  }
}

export async function archiveUserWithStockReturns(input: {
  userId: string
  reason: string
  returns: Array<{
    assignmentId: string
    physicallyReturned: true
    condition: string
    nextStatus: "available" | "maintenance" | "out_of_service" | "retired"
    location?: string
    comment?: string
  }>
}) {
  try {
    const actor = await getCurrentUserProfile()
    if (actor?.role !== "admin" || actor.is_active !== true) {
      return { error: "Seul un administrateur actif peut archiver un utilisateur." }
    }
    if (!input.userId || !Array.isArray(input.returns)) {
      return { error: "Les informations d’archivage sont invalides." }
    }
    if (new Set(input.returns.map((item) => item.assignmentId)).size !== input.returns.length) {
      return { error: "Une affectation apparaît plusieurs fois dans les restitutions." }
    }
    for (const item of input.returns) {
      if (
        !item.assignmentId ||
        item.physicallyReturned !== true ||
        !["new", "excellent", "good", "fair", "poor", "broken"].includes(item.condition) ||
        !["available", "maintenance", "out_of_service", "retired"].includes(item.nextStatus) ||
        (item.condition === "broken" && item.nextStatus === "available")
      ) {
        return { error: "Une restitution contient un état ou un statut invalide." }
      }
    }

    const reason = input.reason.trim()
    const { data, error } = await supabaseAdmin.rpc("archive_stock_user", {
      p_user_id: input.userId,
      p_archive_reason: reason || null,
      p_return_items: input.returns.map((item) => ({
        assignment_id: item.assignmentId,
        physically_returned: item.physicallyReturned,
        condition: item.condition,
        next_status: item.nextStatus,
        location: item.location?.trim() || null,
        comment: item.comment?.trim() || null,
      })),
      p_actor_id: actor.id,
    })
    if (error) {
      console.error("Error archiving user with stock returns:", error)
      return { error: error.message }
    }
    if (
      !isRecord(data) ||
      typeof data.user_id !== "string" ||
      typeof data.archived_at !== "string" ||
      typeof data.archived_now !== "boolean" ||
      typeof data.returned_count !== "number" ||
      typeof data.pending_count !== "number"
    ) {
      throw new Error("La procédure d’archivage n’a pas retourné son résultat.")
    }

    const result = {
      user_id: data.user_id,
      archived_at: data.archived_at,
      archived_now: data.archived_now,
      returned_count: data.returned_count,
      pending_count: data.pending_count,
    }
    let warning: string | undefined

    if (result.archived_now) {
      const { error: authError } = await supabaseAdmin.auth.admin.updateUserById(input.userId, {
        ban_duration: "876000h",
      })
      if (authError) {
        console.error("Profile archived, but Supabase Auth account could not be banned:", authError)
        warning = "Le profil est archivé et le matériel traité, mais le blocage Supabase Auth a échoué. Les sessions existantes doivent être révoquées manuellement."
      }
    }

    for (const path of [
      "/dashboard/users",
      "/dashboard/stock",
      "/dashboard/stock/equipments",
      "/dashboard/stock/assignments",
      "/dashboard/stock/history",
    ]) {
      revalidatePath(path)
    }

    return { success: true, data: result, warning }
  } catch (error) {
    console.error("Error in archiveUserWithStockReturns:", error)
    return {
      error: error instanceof Error
        ? error.message
        : "Une erreur inattendue a empêché l’archivage de l’utilisateur.",
    }
  }
}

export async function decideRegistration(userId: string, decision: 'approved' | 'rejected'): Promise<ActionState> {
  const actor = await getCurrentUserProfile()
  if (actor?.role !== 'admin' || !actor.is_active) return { error: 'Seul un administrateur actif peut traiter une demande.' }
  if (actor.id === userId) return { error: 'Vous ne pouvez pas traiter votre propre demande.' }
  if (decision !== 'approved' && decision !== 'rejected') return { error: 'Décision invalide.' }

  const { data: profile, error: lookupError } = await supabaseAdmin
    .from('profiles').select('email').eq('id', userId).eq('account_status', 'pending').maybeSingle()
  if (lookupError || !profile) {
    if (lookupError) console.error('Registration lookup failed:', lookupError)
    return { error: 'Demande introuvable ou déjà traitée.' }
  }
  if (decision === 'approved' && !isProfessionalEmail(profile.email)) {
    return { error: 'Cette adresse ne correspond pas au domaine professionnel autorisé.' }
  }
  const { error } = await supabaseAdmin.from('profiles')
    .update({ account_status: decision, is_active: decision === 'approved' })
    .eq('id', userId).eq('account_status', 'pending').eq('email', profile.email).select('id').single()
  if (error) {
    console.error('Registration decision failed:', error)
    if (error.message.includes('registration_has_sessions')) {
      return { error: 'Cette demande possède des sessions existantes. Contactez le responsable Supabase avant de la traiter.' }
    }
    return { error: 'Impossible de traiter la demande. Vérifiez le compte et réessayez.' }
  }
  revalidatePath('/dashboard/users')
  if (decision === 'approved') {
    const siteUrl = process.env.NEXT_PUBLIC_SITE_URL || process.env.NEXT_PUBLIC_APP_URL
    if (!siteUrl) {
      console.error('Missing site URL for registration activation')
      return { success: true, warning: 'Compte validé, mais lien non envoyé : URL du site non configurée.' }
    }
    try {
      const { error: emailError } = await supabaseAdmin.auth.resetPasswordForEmail(profile.email, {
        redirectTo: `${siteUrl.replace(/\/+$/, '')}/auth/confirm`,
      })
      if (emailError) throw emailError
    } catch (emailError) {
      console.error('Registration activation email failed:', emailError)
      return { success: true, warning: 'Compte validé, mais le lien n’a pas été envoyé. Renvoyez le lien de réinitialisation.' }
    }
  }
  return { success: true }
}