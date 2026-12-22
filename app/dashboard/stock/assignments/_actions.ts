"use server"

import { supabaseAdmin } from "@/lib/supabase-admin"
import { createClient } from "@/utils/supabase/server"
import { revalidatePath } from "next/cache"
import { requireStockAdmin, requireStockManagerOrAdmin } from "@/lib/stock-security"

type ActionState = {
  error?: string
  success?: boolean
  data?: unknown
} | null
type ActionResult = Exclude<ActionState, null>

async function getCurrentUserId(): Promise<string | null> {
  const supabase = await createClient()
  const { data: { user }, error } = await supabase.auth.getUser()
  return error || !user ? null : user.id
}

/**
 * Helper function to get current authenticated user ID
 */
// ===================================================================
// STOCK ASSIGNMENTS ACTIONS
// ===================================================================

/**
 * Get all stock assignments with user and model details
 */
export async function getStockAssignments() {
  try {
    // Fetch assignments with joined stock model and category + user profile
    const { data, error } = await supabaseAdmin
      .from('stock_assignments')
      .select(`
        id, assignment_number, stock_model_id, user_id,
        serial_number, imei_1, imei_2, ip_address,
        condition, status, assigned_date, returned_date, notes,
        department, subsidiary, created_at, updated_at,
        stock_models:stock_model_id (
          id, category_id, brand, model, model_number,
          stock_categories:category_id (name, icon)
        ),
        profiles:user_id (
          full_name, email, avatar_url, role
        )
      `)
      .order('assigned_date', { ascending: false })

    if (error) {
      console.error("Error fetching stock assignments:", error)
      return []
    }

    // Flatten/enrich rows to match table expectations and filtering
    const assignments = (data || []).map((row) => {
      const sm = row.stock_models?.[0] || {}
      const sc = sm.stock_categories?.[0] || {}
      const profile = row.profiles?.[0] || {}
      return {
        id: row.id,
        assignment_id: row.id,
        assignment_number: row.assignment_number,
        stock_model_id: row.stock_model_id,
        user_id: row.user_id,
        serial_number: row.serial_number,
        imei_1: row.imei_1,
        imei_2: row.imei_2,
        ip_address: row.ip_address,
        condition: row.condition,
        status: row.status,
        assigned_date: row.assigned_date,
        returned_date: row.returned_date,
        notes: row.notes,
        department: row.department,
        subsidiary: row.subsidiary,
        created_at: row.created_at,
        updated_at: row.updated_at,
        // Enriched category and model fields
        category_id: sm.category_id ?? null,
        category_name: sc.name ?? null,
        category_icon: sc.icon ?? null,
        brand: sm.brand ?? null,
        model: sm.model ?? null,
        model_number: sm.model_number ?? null,
        // User fields
        full_name: profile.full_name ?? null,
        email: profile.email ?? null,
        user_avatar: profile.avatar_url ?? null,
        user_role: profile.role ?? null,
      }
    })

    return assignments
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
  void state
  void formData
  return { error: "Création directe désactivée. Utilisez l’action d’attribution d’un équipement physique." }
}
export async function updateStockAssignment(assignmentId: string, formData: FormData): Promise<ActionResult> {
  void assignmentId
  void formData
  return { error: "Modification directe désactivée pour préserver l’historique des affectations." }
}
export async function updateStockAssignmentStatus(assignmentId: string, status: string): Promise<ActionState> {
  void assignmentId
  void status
  return { error: "Modification directe désactivée. Utilisez les actions de restitution ou réaffectation." }
}
export async function archiveStockAssignment(assignmentId: string, archiveReason?: string): Promise<ActionState> {
  void assignmentId
  void archiveReason
  return { error: "Archivage direct désactivé pour préserver l’historique des affectations." }
}
export async function unarchiveStockAssignment(assignmentId: string, newUserId?: string): Promise<ActionState> {
  void assignmentId
  void newUserId
  return { error: "Restauration directe désactivée. Utilisez les actions transactionnelles du stock." }
}
export async function getArchivedAssignments() {
  try {
    const { data: assignments, error } = await supabaseAdmin
      .from('stock_assignments')
      .select(`
        id, assignment_number, stock_model_id, user_id,
        serial_number, imei_1, imei_2, ip_address,
        condition, status, assigned_date, returned_date, 
        archived_date, archived_by, last_user_id, archive_reason,
        notes, department, subsidiary, created_at, updated_at,
        stock_models:stock_model_id (
          id, name, brand, model, model_number,
          specifications, purchase_price, sell_price,
          stock_categories:category_id (name, icon)
        ),
        profiles:user_id (
          full_name, email, avatar_url, role
        ),
        last_user:last_user_id (
          full_name, email, avatar_url, role
        ),
        archived_by_user:archived_by (
          full_name, email, avatar_url, role
        )
      `)
      .eq('status', 'archived')
      .order('archived_date', { ascending: false })

    if (error) {
      console.error("Error fetching archived assignments:", error)
      return []
    }

    // Flatten/enrich the data
    const archivedAssignments = (assignments || []).map((row) => {
      const sm = row.stock_models?.[0] || {}
      const sc = sm.stock_categories?.[0] || {}
      const profile = row.profiles?.[0] || {}
      const lastUser = row.last_user?.[0] || {}
      const archivedByUser = row.archived_by_user?.[0] || {}
      
      return {
        id: row.id,
        assignment_number: row.assignment_number,
        stock_model_id: row.stock_model_id,
        user_id: row.user_id,
        serial_number: row.serial_number,
        imei_1: row.imei_1,
        imei_2: row.imei_2,
        ip_address: row.ip_address,
        condition: row.condition,
        status: row.status,
        assigned_date: row.assigned_date,
        returned_date: row.returned_date,
        archived_date: row.archived_date,
        archived_by: row.archived_by,
        last_user_id: row.last_user_id,
        archive_reason: row.archive_reason,
        notes: row.notes,
        department: row.department,
        subsidiary: row.subsidiary,
        created_at: row.created_at,
        updated_at: row.updated_at,
        
        // Equipment details
        equipment_name: sm.name,
        equipment_brand: sm.brand,
        equipment_model: sm.model,
        equipment_model_number: sm.model_number,
        purchase_price: sm.purchase_price,
        sell_price: sm.sell_price,
        specifications: sm.specifications,
        
        // Category details
        category_name: sc.name,
        category_icon: sc.icon,
        
        // Current user details
        current_user_name: profile.full_name,
        current_user_email: profile.email,
        current_user_avatar: profile.avatar_url,
        current_user_role: profile.role,
        
        // Last user details
        last_user_name: lastUser.full_name,
        last_user_email: lastUser.email,
        last_user_avatar: lastUser.avatar_url,
        last_user_role: lastUser.role,
        
        // Archived by user details
        archived_by_name: archivedByUser.full_name,
        archived_by_email: archivedByUser.email,
        archived_by_avatar: archivedByUser.avatar_url,
        archived_by_role: archivedByUser.role,
      }
    })

    return archivedAssignments
  } catch (error) {
    console.error("Error in getArchivedAssignments:", error)
    return []
  }
}

/**
 * Delete a stock assignment
 */
export async function deleteStockAssignment(assignmentId: string): Promise<ActionState> {
  void assignmentId
  return {
    error: "La suppression d'une affectation est interdite afin de préserver l'historique.",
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
 * Get mapping of stock model id -> category_id
 */
export async function getStockModelCategoryMap() {
  try {
    const { data, error } = await supabaseAdmin
      .from('stock_models')
      .select('id, category_id')

    if (error) {
      console.error("Error fetching stock model category map:", error)
      return []
    }

    return data || []
  } catch (error) {
    console.error("Error in getStockModelCategoryMap:", error)
    return []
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
    await requireStockManagerOrAdmin()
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
    await requireStockManagerOrAdmin()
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
    await requireStockAdmin()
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

// Get equipment reports statistics
export async function getEquipmentReportsStatistics() {
  try {
    const { data: reports, error } = await supabaseAdmin
      .from('equipment_reports')
      .select('id, report_status')

    if (error) {
      console.error("Error fetching equipment reports statistics:", error)
      return { total_reports: 0 }
    }

    const totalReports = reports?.length || 0

    return {
      total_reports: totalReports
    }
  } catch (error) {
    console.error("Error in getEquipmentReportsStatistics:", error)
    return { total_reports: 0 }
  }
}
