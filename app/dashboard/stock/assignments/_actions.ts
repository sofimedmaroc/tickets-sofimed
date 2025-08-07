"use server"

import { supabaseAdmin } from "@/lib/supabase-admin"
import { createClient } from "@/utils/supabase/server"
import { revalidatePath } from "next/cache"

type ActionState = {
  error?: string
  success?: boolean
  data?: any
} | null

/**
 * Helper function to get current authenticated user ID
 */
async function getCurrentUserId(): Promise<string | null> {
  try {
    const supabase = await createClient()
    const { data: { user }, error } = await supabase.auth.getUser()
    
    if (error || !user) {
      console.error('Error getting current user:', error)
      return null
    }
    
    return user.id
  } catch (error) {
    console.error('Exception getting current user:', error)
    return null
  }
}

// ===================================================================
// STOCK ASSIGNMENTS ACTIONS
// ===================================================================

/**
 * Get all stock assignments with user and model details
 */
export async function getStockAssignments() {
  try {
    const { data: assignments, error } = await supabaseAdmin
      .from('stock_model_users')
      .select('*')
      .order('assigned_date', { ascending: false })

    if (error) {
      console.error("Error fetching stock assignments:", error)
      return []
    }

    return assignments || []
  } catch (error) {
    console.error("Error in getStockAssignments:", error)
    return []
  }
}

/**
 * Get a single stock assignment with details
 */
export async function getStockAssignment(assignmentId: string) {
  try {
    const { data: assignment, error } = await supabaseAdmin
      .from('stock_model_users')
      .select('*')
      .eq('assignment_id', assignmentId)
      .single()

    if (error) {
      console.error("Error fetching stock assignment:", error)
      return null
    }

    return assignment
  } catch (error) {
    console.error("Error in getStockAssignment:", error)
    return null
  }
}

/**
 * Create a new stock assignment
 */
export async function createStockAssignment(state: ActionState, formData: FormData): Promise<ActionState> {
  try {
    const stockModelId = formData.get("stock_model_id") as string
    const userId = formData.get("user_id") as string
    const serialNumber = formData.get("serial_number") as string
    const imei1 = formData.get("imei_1") as string
    const imei2 = formData.get("imei_2") as string
    const ipAddress = formData.get("ip_address") as string
    const condition = formData.get("condition") as string || 'good'
    const notes = formData.get("notes") as string

    if (!stockModelId || !userId) {
      return { error: "Stock model and user are required" }
    }

    // Get user profile for department and subsidiary
    const { data: userProfile } = await supabaseAdmin
      .from('profiles')
      .select('department, subsidiary')
      .eq('id', userId)
      .single()

    const assignmentData = {
      stock_model_id: stockModelId,
      user_id: userId,
      serial_number: serialNumber?.trim() || null,
      imei_1: imei1?.trim() || null,
      imei_2: imei2?.trim() || null,
      ip_address: ipAddress?.trim() || null,
      condition: condition,
      notes: notes?.trim() || null,
      department: userProfile?.department || 'General',
      subsidiary: userProfile?.subsidiary || 'Main'
    }

    const { data: newAssignment, error } = await supabaseAdmin
      .from('stock_assignments')
      .insert(assignmentData)
      .select()
      .single()

    if (error) {
      console.error("Error creating stock assignment:", error)
      return { error: error.message }
    }

    revalidatePath("/dashboard/stock/assignments")
    revalidatePath("/dashboard/stock")
    return { success: true, data: newAssignment }
    
  } catch (error) {
    console.error("Error in createStockAssignment:", error)
    return { error: "Failed to create stock assignment" }
  }
}

/**
 * Update a stock assignment
 */
export async function updateStockAssignment(assignmentId: string, formData: FormData): Promise<ActionState> {
  try {
    const serialNumber = formData.get("serial_number") as string
    const imei1 = formData.get("imei_1") as string
    const imei2 = formData.get("imei_2") as string
    const ipAddress = formData.get("ip_address") as string
    const condition = formData.get("condition") as string
    const status = formData.get("status") as string
    const notes = formData.get("notes") as string

    const updateData = {
      serial_number: serialNumber?.trim() || null,
      imei_1: imei1?.trim() || null,
      imei_2: imei2?.trim() || null,
      ip_address: ipAddress?.trim() || null,
      condition: condition || 'good',
      status: status || 'assigned',
      notes: notes?.trim() || null
    }

    const { data: updatedAssignment, error } = await supabaseAdmin
      .from('stock_assignments')
      .update(updateData)
      .eq('id', assignmentId)
      .select()
      .single()

    if (error) {
      console.error("Error updating stock assignment:", error)
      return { error: error.message }
    }

    revalidatePath("/dashboard/stock/assignments")
    revalidatePath("/dashboard/stock")
    return { success: true, data: updatedAssignment }
    
  } catch (error) {
    console.error("Error in updateStockAssignment:", error)
    return { error: "Failed to update stock assignment" }
  }
}

/**
 * Update stock assignment status
 */
export async function updateStockAssignmentStatus(assignmentId: string, status: string): Promise<ActionState> {
  try {
    const updateData: any = { status }
    
    if (status === 'returned') {
      updateData.returned_date = new Date().toISOString().split('T')[0]
    }

    const { error } = await supabaseAdmin
      .from('stock_assignments')
      .update(updateData)
      .eq('id', assignmentId)

    if (error) {
      console.error("Error updating assignment status:", error)
      return { error: error.message }
    }

    revalidatePath("/dashboard/stock/assignments")
    revalidatePath("/dashboard/stock")
    return { success: true }
    
  } catch (error) {
    console.error("Error in updateStockAssignmentStatus:", error)
    return { error: "Failed to update assignment status" }
  }
}

/**
 * Delete a stock assignment
 */
export async function deleteStockAssignment(assignmentId: string): Promise<ActionState> {
  try {
    const { error } = await supabaseAdmin
      .from('stock_assignments')
      .delete()
      .eq('id', assignmentId)

    if (error) {
      console.error("Error deleting stock assignment:", error)
      return { error: error.message }
    }

    revalidatePath("/dashboard/stock/assignments")
    revalidatePath("/dashboard/stock")
    return { success: true }
    
  } catch (error) {
    console.error("Error in deleteStockAssignment:", error)
    return { error: "Failed to delete stock assignment" }
  }
}

// ===================================================================
// UTILITY ACTIONS
// ===================================================================

/**
 * Search users for assignment
 */
export async function searchUsersForAssignment(query: string, limit: number = 10) {
  try {
    const { data, error } = await supabaseAdmin
      .from('profiles')
      .select('id, full_name, email, avatar_url, role, department, subsidiary')
      .or(`full_name.ilike.%${query}%,email.ilike.%${query}%`)
      .limit(limit)

    if (error) {
      console.error('Error searching users:', error)
      return []
    }

    return data || []
  } catch (error) {
    console.error('Error in searchUsersForAssignment:', error)
    return []
  }
}

/**
 * Get stock models for assignment
 */
export async function getStockModels() {
  try {
    const { data: models, error } = await supabaseAdmin
      .from('stock_model_stats')
      .select('*')
      .order('name')

    if (error) {
      console.error("Error fetching stock models:", error)
      return []
    }

    return models || []
  } catch (error) {
    console.error("Error in getStockModels:", error)
    return []
  }
}

/**
 * Get stock statistics
 */
export async function getStockStatistics() {
  try {
    const { data: stats, error } = await supabaseAdmin
      .from('stock_model_stats')
      .select('*')

    if (error) {
      console.error("Error fetching stock statistics:", error)
      return {}
    }

    // Calculate totals
    const totals = {
      total_models: stats?.length || 0,
      total_assignments: stats?.reduce((sum, model) => sum + (model.total_assignments || 0), 0) || 0,
      active_assignments: stats?.reduce((sum, model) => sum + (model.active_assignments || 0), 0) || 0,
      total_value: stats?.reduce((sum, model) => sum + (model.total_value || 0), 0) || 0
    }

    return { stats: stats || [], totals }
  } catch (error) {
    console.error("Error in getStockStatistics:", error)
    return { stats: [], totals: {} }
  }
} 