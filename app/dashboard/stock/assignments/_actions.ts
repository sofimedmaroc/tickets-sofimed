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
      return { stats: [], totals: { total_models: 0, total_assignments: 0, active_assignments: 0, total_value: 0 } }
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
    return { stats: [], totals: { total_models: 0, total_assignments: 0, active_assignments: 0, total_value: 0 } }
  }
}

/**
 * Get subsidiary logo by name (for display in UI)
 */
export async function getSubsidiaryLogo(subsidiaryName: string) {
  try {
    // Map subsidiary names to local logo files for UI display
    const logoMap: Record<string, string> = {
      'sofimed': '/logo/sofimed-min.png',
      'sofimed-fz': '/logo/sofimed-fz-min.png',
      'jensen': '/logo/jensen-pompes-min.png',
      'petronaco': '/logo/petronaco-min.png',
      'sonepam': '/logo/sonepam-min.png',
      'said_you': '/logo/said_you.png'
    }

    // Normalize the subsidiary name for matching
    const normalizedName = subsidiaryName.toLowerCase().replace(/[^a-z0-9]/g, '-')
    console.log(`Looking for logo for subsidiary: "${subsidiaryName}" (normalized: "${normalizedName}")`)
    
    // Find the matching logo
    for (const [key, logoPath] of Object.entries(logoMap)) {
      if (normalizedName.includes(key) || key.includes(normalizedName)) {
        console.log(`Found logo for ${subsidiaryName}: ${logoPath}`)
        return logoPath
      }
    }
    
    // If no match found, use a default logo
    console.log(`No specific logo found for ${subsidiaryName}, using default`)
    return '/logo/sofimed-min.png'
  } catch (error) {
    console.error("Error in getSubsidiaryLogo:", error)
    return '/logo/sofimed-min.png'
  }
} 

// Equipment Report Actions
export async function createEquipmentReport(formData: FormData) {
  try {
    const currentUserId = await getCurrentUserId()
    if (!currentUserId) {
      return { error: "Authentication required" }
    }

    // Debug: Log all form data
    console.log('Debug - FormData contents:')
    for (const [key, value] of formData.entries()) {
      console.log(`  ${key}: ${value}`)
    }

    // Extract form data
    const reportData = {
      user_id: formData.get('user_id') as string,
      user_name: formData.get('user_name') as string,
      user_department: formData.get('user_department') as string,
      user_role: formData.get('user_role') as string,
      user_email: formData.get('user_email') as string,
      user_subsidiary: formData.get('user_subsidiary') as string,
      
      assignment_id: formData.get('assignment_id') as string,
      equipment_name: formData.get('equipment_name') as string,
      equipment_serial: formData.get('equipment_serial') as string,
      equipment_model: formData.get('equipment_model') as string,
      assignment_date: formData.get('assignment_date') as string,
      
      screen_problem: formData.get('screen_problem') as string,
      keyboard_problem: formData.get('keyboard_problem') as string,
      mouse_problem: formData.get('mouse_problem') as string,
      loss_problem: formData.get('loss_problem') as string,
      theft_problem: formData.get('theft_problem') as string,
      motherboard_problem: formData.get('motherboard_problem') as string,
      other_problem: formData.get('other_problem') as string,
      
      comments: formData.get('comments') as string,
      report_current_date: formData.get('report_current_date') as string,
      
      pdf_file_path: formData.get('pdf_file_path') as string,
      pdf_file_name: formData.get('pdf_file_name') as string,
      
      created_by: currentUserId
    }

    // Debug: Log the extracted report data
    console.log('Debug - Extracted reportData:', reportData)

    // Generate report number
    const reportNumber = `ER-${Date.now()}-${Math.random().toString(36).substr(2, 5).toUpperCase()}`

    const { data, error } = await supabaseAdmin
      .from('equipment_reports')
      .insert({
        ...reportData,
        report_number: reportNumber,
        report_status: 'submitted'
      })
      .select()
      .single()

    if (error) {
      console.error("Error creating equipment report:", error)
      return { error: error.message }
    }

    revalidatePath('/dashboard/stock/assignments')
    return { success: true, data }
  } catch (error) {
    console.error("Error in createEquipmentReport:", error)
    return { error: "Failed to create report" }
  }
}

// Get all equipment reports
export async function getEquipmentReports() {
  try {
    const { data: reports, error } = await supabaseAdmin
      .from('equipment_reports')
      .select('*')
      .order('created_at', { ascending: false })

    if (error) {
      console.error("Error fetching equipment reports:", error)
      return []
    }
    
    console.log('Debug - Equipment reports fetched:', reports)
    return reports || []
  } catch (error) {
    console.error("Error in getEquipmentReports:", error)
    return []
  }
}

// Get a single equipment report
export async function getEquipmentReport(reportId: string) {
  try {
    const { data: report, error } = await supabaseAdmin
      .from('equipment_reports')
      .select(`
        *,
        profiles!equipment_reports_user_id_fkey(full_name, email),
        stock_assignments(assignment_number, serial_number, imei_1, imei_2)
      `)
      .eq('id', reportId)
      .single()

    if (error) {
      console.error("Error fetching equipment report:", error)
      return null
    }
    return report
  } catch (error) {
    console.error("Error in getEquipmentReport:", error)
    return null
  }
}

// Update equipment report status
export async function updateEquipmentReportStatus(reportId: string, status: string, notes?: string) {
  try {
    const currentUserId = await getCurrentUserId()
    if (!currentUserId) {
      return { error: "Authentication required" }
    }

    const { data, error } = await supabaseAdmin
      .from('equipment_reports')
      .update({
        report_status: status,
        updated_at: new Date().toISOString(),
        updated_by: currentUserId
      })
      .eq('id', reportId)
      .select()
      .single()

    if (error) {
      console.error("Error updating equipment report status:", error)
      return { error: error.message }
    }

    // Add to status history
    if (notes) {
      await supabaseAdmin
        .from('equipment_report_status_history')
        .insert({
          report_id: reportId,
          status: status,
          changed_by: currentUserId,
          notes: notes
        })
    }

    revalidatePath('/dashboard/stock/assignments')
    return { success: true, data }
  } catch (error) {
    console.error("Error in updateEquipmentReportStatus:", error)
    return { error: "Failed to update report status" }
  }
}

// Delete equipment report
export async function deleteEquipmentReport(reportId: string) {
  try {
    const currentUserId = await getCurrentUserId()
    if (!currentUserId) {
      return { error: "Authentication required" }
    }

    const { error } = await supabaseAdmin
      .from('equipment_reports')
      .delete()
      .eq('id', reportId)

    if (error) {
      console.error("Error deleting equipment report:", error)
      return { error: error.message }
    }

    revalidatePath('/dashboard/stock/assignments')
    return { success: true }
  } catch (error) {
    console.error("Error in deleteEquipmentReport:", error)
    return { error: "Failed to delete report" }
  }
}

// Get reports by user
export async function getEquipmentReportsByUser(userId: string) {
  try {
    const { data: reports, error } = await supabaseAdmin
      .from('equipment_reports')
      .select(`
        *,
        stock_assignments!equipment_reports_assignment_id_fkey(assignment_number, model_name)
      `)
      .eq('user_id', userId)
      .order('created_at', { ascending: false })

    if (error) {
      console.error("Error fetching user equipment reports:", error)
      return []
    }
    return reports || []
  } catch (error) {
    console.error("Error in getEquipmentReportsByUser:", error)
    return []
  }
}

// Get reports by subsidiary
export async function getEquipmentReportsBySubsidiary(subsidiary: string) {
  try {
    const { data: reports, error } = await supabaseAdmin
      .from('equipment_reports')
      .select(`
        *,
        profiles!equipment_reports_user_id_fkey(full_name, email),
        stock_assignments!equipment_reports_assignment_id_fkey(assignment_number, model_name)
      `)
      .eq('user_subsidiary', subsidiary)
      .order('created_at', { ascending: false })

    if (error) {
      console.error("Error fetching subsidiary equipment reports:", error)
      return []
    }
    return reports || []
  } catch (error) {
    console.error("Error in getEquipmentReportsBySubsidiary:", error)
    return []
  }
} 