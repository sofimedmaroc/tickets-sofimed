"use server"

import { supabaseAdmin } from "@/lib/supabase-admin"
import { revalidatePath } from "next/cache"

type ActionState = {
  error?: string
  success?: boolean
} | null

export async function createUser(state: ActionState, formData: FormData): Promise<ActionState> {
  try {
    // Extract form data
    const userData = {
      email: formData.get("email") as string,
      password: 'temp123!', // You'll want to generate this or get from form
      user_metadata: {
        full_name: formData.get("full_name") as string,
        department: formData.get("department") as string,
        subsidiary: formData.get("subsidiary") as string,
        phone_number: formData.get("phone_number") as string || null,
        role: formData.get("role") as string,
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
} 