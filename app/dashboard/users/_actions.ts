"use server"

import { supabaseAdmin } from "@/lib/supabase-admin"
import { revalidatePath } from "next/cache"
import { v4 as uuidv4 } from 'uuid'
import sharp from 'sharp'

type ActionState = {
  error?: string
  success?: boolean
} | null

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
    }

    const { data, error } = await supabaseAdmin.auth.admin.createUser(userData)
    
    if (error) {
      console.error("Error creating user:", error)
      return { error: error.message }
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