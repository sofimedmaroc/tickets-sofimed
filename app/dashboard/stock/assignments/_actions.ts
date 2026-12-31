"use server"

import { supabaseAdmin } from "@/lib/supabase-admin"
import { createClient } from "@/utils/supabase/server"
import { revalidatePath } from "next/cache"
import { requireStockAdmin, requireStockManagerOrAdmin } from "@/lib/stock-security"
import { getLocalSubsidiaryLogoPath } from "@/lib/subsidiary-logo"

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
      .is('deleted_at', null)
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
      .is('deleted_at', null)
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

export async function searchEquipmentReportUsers(query: string) {
  const search = query.trim()
  if (search.length < 2) return []

  const startedAt = Date.now()
  console.info('[equipment-report-search]', { event: 'started', queryLength: search.length })

  try {
    await requireStockManagerOrAdmin()
    console.info('[equipment-report-search]', { event: 'authorized' })

    const { data, error } = await supabaseAdmin
      .from('profiles')
      .select('id, full_name, department, job_title, phone_number, subsidiary')
      .eq('is_active', true)
      .is('archived_at', null)
      .ilike('full_name', `%${search}%`)
      .order('full_name')
      .limit(10)
      .abortSignal(AbortSignal.timeout(8_000))

    if (error) {
      console.warn('[equipment-report-search]', {
        event: 'query_failed',
        code: error.code,
        durationMs: Date.now() - startedAt,
      })
      throw new Error('Unable to search collaborators')
    }

    console.info('[equipment-report-search]', {
      event: 'completed',
      resultCount: data?.length ?? 0,
      durationMs: Date.now() - startedAt,
    })
    return data || []
  } catch (error) {
    console.warn('[equipment-report-search]', {
      event: 'failed',
      errorName: error instanceof Error ? error.name : 'UnknownError',
      durationMs: Date.now() - startedAt,
    })
    throw error
  }
}

export async function getEquipmentReportAssignments(userId: string) {
  await requireStockManagerOrAdmin()

  const { data: assignments, error: assignmentError } = await supabaseAdmin
    .from('stock_assignments')
    .select('id, user_id, stock_model_id, equipment_id, assigned_at, assigned_date, serial_number, imei_1, imei_2')
    .eq('user_id', userId)
    .eq('status', 'assigned')
    .is('ended_at', null)
    .is('deleted_at', null)
    .order('assigned_at', { ascending: false })

  if (assignmentError) {
    console.error('Error fetching equipment report assignments:', assignmentError)
    throw new Error('Unable to load assigned equipment')
  }

  const activeAssignments = assignments || []
  const equipmentIds = activeAssignments
    .map((assignment) => assignment.equipment_id)
    .filter((equipmentId): equipmentId is string => equipmentId !== null)

  const { data: equipmentRows, error: equipmentError } = equipmentIds.length
    ? await supabaseAdmin
        .from('stock_equipments')
        .select('id, model_id, equipment_number, serial_number, imei_1, imei_2')
        .in('id', equipmentIds)
    : { data: [], error: null }

  if (equipmentError) {
    console.error('Error fetching assigned stock equipment:', equipmentError)
    throw new Error('Unable to load assigned equipment details')
  }

  const equipmentById = new Map(
    (equipmentRows || []).map((equipment) => [equipment.id, equipment]),
  )
  const modelIds = [...new Set([
    ...(equipmentRows || []).map((equipment) => equipment.model_id),
    ...activeAssignments
      .filter((assignment) => assignment.equipment_id === null && assignment.stock_model_id !== null)
      .map((assignment) => assignment.stock_model_id as string),
  ])]
  const { data: models, error: modelError } = modelIds.length
    ? await supabaseAdmin
        .from('stock_models')
        .select('id, name, brand, model, model_number')
        .in('id', modelIds)
    : { data: [], error: null }

  if (modelError) {
    console.error('Error fetching assigned stock models:', modelError)
    throw new Error('Unable to load assigned equipment models')
  }

  const modelsById = new Map((models || []).map((model) => [model.id, model]))

  return activeAssignments.flatMap((assignment) => {
    const isHistorical = assignment.equipment_id === null
    const equipment = assignment.equipment_id
      ? equipmentById.get(assignment.equipment_id)
      : undefined
    if (!isHistorical && !equipment) return []

    const modelId = isHistorical ? assignment.stock_model_id : equipment?.model_id
    const model = modelId ? modelsById.get(modelId) : undefined
    return [{
      assignment_id: assignment.id,
      user_id: assignment.user_id,
      assigned_at: assignment.assigned_at,
      assigned_date: assignment.assigned_date,
      is_historical: isHistorical,
      equipment_number: isHistorical ? null : equipment?.equipment_number || null,
      serial_number: isHistorical ? assignment.serial_number : equipment?.serial_number || null,
      imei_1: isHistorical ? assignment.imei_1 : equipment?.imei_1 || null,
      imei_2: isHistorical ? assignment.imei_2 : equipment?.imei_2 || null,
      equipment_name: model?.name || [model?.brand, model?.model].filter(Boolean).join(' '),
      brand: model?.brand || '',
      model: model?.model || '',
      model_number: model?.model_number || '',
    }]
  })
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
  return getLocalSubsidiaryLogoPath(subsidiaryName) ?? "/logo/sofimed-min.png"
}

// Equipment Report Actions
export async function createEquipmentReport(formData: FormData) {
  try {
    await requireStockManagerOrAdmin()
    const currentUserId = await getCurrentUserId()
    if (!currentUserId) {
      return { error: "Authentication required" }
    }

    // Extract form data
    const reportData = {
      user_id: formData.get('user_id') as string,
      user_name: formData.get('user_name') as string,
      user_department: formData.get('user_department') as string,
      user_role: null,
      user_email: null,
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
      return { error: "Unable to create report" }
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
    await requireStockManagerOrAdmin()
    const { data: reports, error } = await supabaseAdmin
      .from('equipment_reports')
      .select('*')
      .order('created_at', { ascending: false })

    if (error) {
      console.error("Error fetching equipment reports:", error)
      throw new Error("Unable to load equipment reports")
    }
    
    return reports || []
  } catch (error) {
    console.error("Error in getEquipmentReports:", error)
    throw new Error("Unable to load equipment reports")
  }
}

// Get a single equipment report
export async function getEquipmentReport(reportId: string) {
  try {
    await requireStockManagerOrAdmin()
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
      throw new Error("Unable to load equipment report")
    }
    return report
  } catch (error) {
    console.error("Error in getEquipmentReport:", error)
    throw new Error("Unable to load equipment report")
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
    await requireStockManagerOrAdmin()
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
      throw new Error("Unable to load equipment reports")
    }
    return reports || []
  } catch (error) {
    console.error("Error in getEquipmentReportsByUser:", error)
    throw new Error("Unable to load equipment reports")
  }
}

// Get reports by subsidiary
export async function getEquipmentReportsBySubsidiary(subsidiary: string) {
  try {
    await requireStockManagerOrAdmin()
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
      throw new Error("Unable to load equipment reports")
    }
    return reports || []
  } catch (error) {
    console.error("Error in getEquipmentReportsBySubsidiary:", error)
    throw new Error("Unable to load equipment reports")
  }
}

// Get equipment reports statistics
export async function getEquipmentReportsStatistics() {
  try {
    await requireStockManagerOrAdmin()
    const { data: reports, error } = await supabaseAdmin
      .from('equipment_reports')
      .select('id, report_status')

    if (error) {
      console.error("Error fetching equipment reports statistics:", error)
      throw new Error("Unable to load report statistics")
    }

    const totalReports = reports?.length || 0

    return {
      total_reports: totalReports
    }
  } catch (error) {
    console.error("Error in getEquipmentReportsStatistics:", error)
    throw new Error("Unable to load report statistics")
  }
}
