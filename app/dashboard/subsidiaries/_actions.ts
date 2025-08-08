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
 * Helper function to optimize and upload subsidiary logo image
 */
async function optimizeAndUploadSubsidiaryImage(
  file: File, 
  subsidiaryId: string,
  supabase: any
): Promise<string | null> {
  try {
    // Validate file type
    const allowedTypes = ['image/jpeg', 'image/jpg', 'image/png', 'image/webp']
    if (!allowedTypes.includes(file.type)) {
      throw new Error('File must be a JPEG, PNG, or WebP image')
    }

    // Validate file size (max 5MB for subsidiary logos)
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

    // Determine file extension and content type based on original file
    let fileExtension: string
    let contentType: string
    let optimizedBuffer: Buffer

    if (file.type === 'image/png') {
      fileExtension = 'png'
      contentType = 'image/png'
      optimizedBuffer = await sharp(buffer)
        .resize(200, 200, { 
          fit: 'inside', 
          withoutEnlargement: true 
        })
        .png({ 
          quality: 90,
          progressive: true 
        })
        .toBuffer()
    } else if (file.type === 'image/webp') {
      fileExtension = 'webp'
      contentType = 'image/webp'
      optimizedBuffer = await sharp(buffer)
        .resize(200, 200, { 
          fit: 'inside', 
          withoutEnlargement: true 
        })
        .webp({ 
          quality: 90
        })
        .toBuffer()
    } else {
      // Default to JPEG for jpg/jpeg files
      fileExtension = 'jpg'
      contentType = 'image/jpeg'
      optimizedBuffer = await sharp(buffer)
        .resize(200, 200, { 
          fit: 'inside', 
          withoutEnlargement: true 
        })
        .jpeg({ 
          quality: 90,
          progressive: true 
        })
        .toBuffer()
    }

    // Create file path with original format
    const fileName = `${subsidiaryId}.${fileExtension}`
    const filePath = `subsidiaries/${fileName}`

    // Upload optimized image to Supabase storage
    const { data, error } = await supabase.storage
      .from('assets')
      .upload(filePath, optimizedBuffer, {
        cacheControl: '3600',
        upsert: true,
        contentType: contentType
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
    console.error('Error uploading subsidiary image:', error)
    return null
  }
}

export async function createSubsidiary(state: ActionState, formData: FormData): Promise<ActionState> {
  try {
    // Generate a new UUID for the subsidiary
    const subsidiaryId = uuidv4()
    
    // Extract form data
    const name = formData.get("name") as string
    const imageFile = formData.get("subsidiary_image") as File | null
    
    // Handle image upload if provided (completely optional)
    let imageUrl: string | null = null
    if (imageFile && imageFile.size > 0) {
      try {
        imageUrl = await optimizeAndUploadSubsidiaryImage(imageFile, subsidiaryId, supabaseAdmin)
        // If upload fails, we'll just continue without the image - no error thrown
        if (!imageUrl) {
          console.warn("Image upload failed, continuing without logo")
        }
      } catch (imageError) {
        console.warn("Image upload error, continuing without logo:", imageError)
        // Don't return error - just continue without the image
      }
    }

    // Insert subsidiary into database
    const { data, error } = await supabaseAdmin
      .from('subsidiaries')
      .insert({
        id: subsidiaryId,
        name: name.trim(),
        image: imageUrl, // This can be null
        created_at: new Date().toISOString(),
        updated_at: new Date().toISOString()
      })
      .select()
      .single()
    
    if (error) {
      console.error("Error creating subsidiary:", error)
      return { error: error.message }
    }

    console.log("Subsidiary created successfully:", data)
    revalidatePath("/dashboard/subsidiaries")
    return { success: true }
    
  } catch (error) {
    console.error("Error creating subsidiary:", error)
    return { error: "Failed to create subsidiary" }
  }
}

// Simple wrapper for direct form submission
export async function createSubsidiarySimple(formData: FormData) {
  const result = await createSubsidiary(null, formData)
  revalidatePath("/dashboard/subsidiaries")
  return result
}