"use server"

import { revalidatePath } from "next/cache"
import { supabaseAdmin } from "@/lib/supabase-admin"

type ActionState = {
  success?: boolean
  error?: string
  data?: any
} | null

/**
 * Create a new department
 */
export async function createDepartment(formData: FormData): Promise<ActionState> {
  try {
    const name = formData.get("name") as string

    if (!name || !name.trim()) {
      return { error: "Le nom du département est requis" }
    }

    // Insert department into database
    const { data, error } = await supabaseAdmin
      .from('departments')
      .insert({
        name: name.trim(),
        created_at: new Date().toISOString(),
        updated_at: new Date().toISOString()
      })
      .select()
      .single()
    
    if (error) {
      console.error("Error creating department:", error)
      // Check for unique constraint violation
      if (error.code === '23505') {
        return { error: "Un département avec ce nom existe déjà" }
      }
      return { error: error.message }
    }

    revalidatePath("/dashboard/departments")
    return { success: true, data }
    
  } catch (error) {
    console.error("Error in createDepartment:", error)
    return { error: "Échec de la création du département" }
  }
}

/**
 * Update an existing department
 */
export async function updateDepartment(departmentId: string, formData: FormData): Promise<ActionState> {
  try {
    const name = formData.get("name") as string

    if (!name || !name.trim()) {
      return { error: "Le nom du département est requis" }
    }

    // Update department in database
    const { data, error } = await supabaseAdmin
      .from('departments')
      .update({
        name: name.trim(),
        updated_at: new Date().toISOString()
      })
      .eq('id', departmentId)
      .select()
      .single()
    
    if (error) {
      console.error("Error updating department:", error)
      // Check for unique constraint violation
      if (error.code === '23505') {
        return { error: "Un département avec ce nom existe déjà" }
      }
      return { error: error.message }
    }

    revalidatePath("/dashboard/departments")
    return { success: true, data }
    
  } catch (error) {
    console.error("Error in updateDepartment:", error)
    return { error: "Échec de la mise à jour du département" }
  }
}

/**
 * Get users in a department
 */
export async function getUsersForDepartment(departmentName: string) {
  try {
    const { data: users, error } = await supabaseAdmin
      .from('profiles')
      .select('id, full_name, email, role, is_active')
      .eq('department', departmentName)
      .order('full_name', { ascending: true })

    if (error) {
      console.error("Error fetching users for department:", error)
      return []
    }

    return users || []
  } catch (error) {
    console.error("Error in getUsersForDepartment:", error)
    return []
  }
}

/**
 * Delete a department
 */
export async function deleteDepartment(departmentId: string): Promise<ActionState> {
  try {
    // First, get the department name
    const { data: department, error: deptError } = await supabaseAdmin
      .from('departments')
      .select('name')
      .eq('id', departmentId)
      .single()

    if (deptError || !department) {
      console.error("Error fetching department:", deptError)
      return { error: "Département introuvable" }
    }

    // Check if department name is used by any profiles (department is stored as TEXT in profiles)
    const { data: profiles, error: checkError } = await supabaseAdmin
      .from('profiles')
      .select('id')
      .eq('department', department.name)
      .limit(1)

    if (checkError) {
      console.error("Error checking department usage:", checkError)
      return { error: "Erreur lors de la vérification de l'utilisation du département" }
    }

    if (profiles && profiles.length > 0) {
      return { error: "Ce département est utilisé par des utilisateurs et ne peut pas être supprimé" }
    }

    // Delete department from database
    const { error } = await supabaseAdmin
      .from('departments')
      .delete()
      .eq('id', departmentId)
    
    if (error) {
      console.error("Error deleting department:", error)
      return { error: error.message }
    }

    revalidatePath("/dashboard/departments")
    return { success: true }
    
  } catch (error) {
    console.error("Error in deleteDepartment:", error)
    return { error: "Échec de la suppression du département" }
  }
}

