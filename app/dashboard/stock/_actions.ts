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
// STOCK MODELS ACTIONS
// ===================================================================

/**
 * Get all stock models with statistics
 */
export async function getStockModels() {
  try {
    const { data: models, error } = await supabaseAdmin
      .from('stock_model_stats')
      .select('*')
      .order('active_assignments', { ascending: false })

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
 * Get a single stock model with details
 */
export async function getStockModel(modelId: string) {
  try {
    const { data: model, error } = await supabaseAdmin
      .from('stock_models')
      .select(`
        *,
        category:stock_categories(name, description, icon)
      `)
      .eq('id', modelId)
      .single()

    if (error) {
      console.error("Error fetching stock model:", error)
      return null
    }

    return model
  } catch (error) {
    console.error("Error in getStockModel:", error)
    return null
  }
}

/**
 * Create a new stock model
 */
export async function createStockModel(state: ActionState, formData: FormData): Promise<ActionState> {
  try {
    const name = formData.get("name") as string
    const description = formData.get("description") as string
    const categoryId = formData.get("category_id") as string
    const brand = formData.get("brand") as string
    const model = formData.get("model") as string
    const characteristic = formData.get("characteristics") as string
    const serialNumber = formData.get("serial_number") as string
    const ipAddress = formData.get("ip_address") as string
    const internalRef = formData.get("internal_ref") as string
    const purchaseDate = formData.get("purchase_date") as string
    const serviceDate = formData.get("service_date") as string
    const warranty = formData.get("warranty") as string
    const condition = formData.get("condition") as string
    const purchasePrice = formData.get("purchase_price") as string
    const sellPrice = formData.get("sell_price") as string

    if (!name || !categoryId || !brand || !model) {
      return { error: "Name, category, brand, and model are required" }
    }

    // Build specifications JSONB object
    const specifications: any = {}
    if (serialNumber?.trim()) specifications.serial_number = serialNumber.trim()
    if (ipAddress?.trim()) specifications.ip_address = ipAddress.trim()
    if (internalRef?.trim()) specifications.internal_ref = internalRef.trim()
    if (purchaseDate) specifications.purchase_date = purchaseDate
    if (serviceDate) specifications.service_date = serviceDate
    if (warranty) specifications.warranty = warranty
    if (condition) specifications.condition = condition
    if (formData.get("imei_1")?.toString().trim()) specifications.imei_1 = formData.get("imei_1")?.toString().trim()
    if (formData.get("imei_2")?.toString().trim()) specifications.imei_2 = formData.get("imei_2")?.toString().trim()

    const modelData = {
      name: name.trim(),
      description: description?.trim() || null,
      category_id: categoryId,
      brand: brand.trim(),
      model: model.trim(),
      characteristics: characteristic?.trim() || null,
      specifications: Object.keys(specifications).length > 0 ? specifications : null,
      purchase_price: purchasePrice ? parseFloat(purchasePrice) : null,
      sell_price: sellPrice ? parseFloat(sellPrice) : null
    }

    const { data: newModel, error } = await supabaseAdmin
      .from('stock_models')
      .insert(modelData)
      .select()
      .single()

    if (error) {
      console.error("Error creating stock model:", error)
      return { error: error.message }
    }

    revalidatePath("/dashboard/stock")
    revalidatePath("/dashboard/stock/categories")
    revalidatePath("/dashboard/stock/assignments")
    return { success: true, data: newModel }
    
  } catch (error) {
    console.error("Error in createStockModel:", error)
    return { error: "Failed to create stock model" }
  }
}

/**
 * Update a stock model
 */
export async function updateStockModel(modelId: string, formData: FormData): Promise<ActionState> {
  try {
    const name = formData.get("name") as string
    const description = formData.get("description") as string
    const categoryId = formData.get("category_id") as string
    const brand = formData.get("brand") as string
    const model = formData.get("model") as string
    const characteristic = formData.get("characteristics") as string
    const serialNumber = formData.get("serial_number") as string
    const ipAddress = formData.get("ip_address") as string
    const internalRef = formData.get("internal_ref") as string
    const purchaseDate = formData.get("purchase_date") as string
    const serviceDate = formData.get("service_date") as string
    const warranty = formData.get("warranty") as string
    const condition = formData.get("condition") as string
    const purchasePrice = formData.get("purchase_price") as string
    const sellPrice = formData.get("sell_price") as string

    if (!name || !categoryId || !brand || !model) {
      return { error: "Name, category, brand, and model are required" }
    }

    // Build specifications JSONB object
    const specifications: any = {}
    if (serialNumber?.trim()) specifications.serial_number = serialNumber.trim()
    if (ipAddress?.trim()) specifications.ip_address = ipAddress.trim()
    if (internalRef?.trim()) specifications.internal_ref = internalRef.trim()
    if (purchaseDate) specifications.purchase_date = purchaseDate
    if (serviceDate) specifications.service_date = serviceDate
    if (warranty) specifications.warranty = warranty
    if (condition) specifications.condition = condition
    if (formData.get("imei_1")?.toString().trim()) specifications.imei_1 = formData.get("imei_1")?.toString().trim()
    if (formData.get("imei_2")?.toString().trim()) specifications.imei_2 = formData.get("imei_2")?.toString().trim()

    const updateData = {
      name: name.trim(),
      description: description?.trim() || null,
      category_id: categoryId,
      brand: brand.trim(),
      model: model.trim(),
      characteristics: characteristic?.trim() || null,
      specifications: Object.keys(specifications).length > 0 ? specifications : null,
      purchase_price: purchasePrice ? parseFloat(purchasePrice) : null,
      sell_price: sellPrice ? parseFloat(sellPrice) : null
    }

    const { data: updatedModel, error } = await supabaseAdmin
      .from('stock_models')
      .update(updateData)
      .eq('id', modelId)
      .select()
      .single()

    if (error) {
      console.error("Error updating stock model:", error)
      return { error: error.message }
    }

    revalidatePath("/dashboard/stock")
    revalidatePath("/dashboard/stock/categories")
    revalidatePath("/dashboard/stock/assignments")
    return { success: true, data: updatedModel }
    
  } catch (error) {
    console.error("Error in updateStockModel:", error)
    return { error: "Failed to update stock model" }
  }
}

/**
 * Delete a stock model
 */
export async function deleteStockModel(modelId: string): Promise<ActionState> {
  try {
    // Check if model has any assignments
    const { data: assignments, error: checkError } = await supabaseAdmin
      .from('stock_assignments')
      .select('id')
      .eq('stock_model_id', modelId)
      .limit(1)

    if (checkError) {
      console.error("Error checking assignments:", checkError)
      return { error: checkError.message }
    }

    if (assignments && assignments.length > 0) {
      return { error: "Cannot delete model with existing assignments" }
    }

    const { error } = await supabaseAdmin
      .from('stock_models')
      .delete()
      .eq('id', modelId)

    if (error) {
      console.error("Error deleting stock model:", error)
      return { error: error.message }
    }

    revalidatePath("/dashboard/stock")
    return { success: true }
    
  } catch (error) {
    console.error("Error in deleteStockModel:", error)
    return { error: "Failed to delete stock model" }
  }
}

// ===================================================================
// STOCK CATEGORIES ACTIONS
// ===================================================================

/**
 * Get all stock categories
 */
export async function getStockCategories() {
  try {
    const { data: categories, error } = await supabaseAdmin
      .from('stock_categories')
      .select('*')
      .order('name')

    if (error) {
      console.error("Error fetching stock categories:", error)
      return []
    }

    return categories || []
  } catch (error) {
    console.error("Error in getStockCategories:", error)
    return []
  }
}

/**
 * Create a new stock category
 */
export async function createStockCategory(state: ActionState, formData: FormData): Promise<ActionState> {
  try {
    const name = formData.get("name") as string
    const description = formData.get("description") as string
    const icon = formData.get("icon") as string

    if (!name) {
      return { error: "Name is required" }
    }

    const categoryData = {
      name: name.trim(),
      description: description?.trim() || null,
      icon: icon?.trim() || null
    }

    const { data: newCategory, error } = await supabaseAdmin
      .from('stock_categories')
      .insert(categoryData)
      .select()
      .single()

    if (error) {
      console.error("Error creating stock category:", error)
      return { error: error.message }
    }

    revalidatePath("/dashboard/stock/categories")
    return { success: true, data: newCategory }
    
  } catch (error) {
    console.error("Error in createStockCategory:", error)
    return { error: "Failed to create stock category" }
  }
}

/**
 * Update stock category status
 */
export async function toggleStockCategoryStatus(categoryId: string): Promise<ActionState> {
  try {
    // Get current status
    const { data: category, error: fetchError } = await supabaseAdmin
      .from('stock_categories')
      .select('is_active')
      .eq('id', categoryId)
      .single()

    if (fetchError) {
      console.error("Error fetching category:", fetchError)
      return { error: fetchError.message }
    }

    const newStatus = !category.is_active

    const { error } = await supabaseAdmin
      .from('stock_categories')
      .update({ is_active: newStatus })
      .eq('id', categoryId)

    if (error) {
      console.error("Error updating category status:", error)
      return { error: error.message }
    }

    revalidatePath("/dashboard/stock/categories")
    return { success: true }
    
  } catch (error) {
    console.error("Error in toggleStockCategoryStatus:", error)
    return { error: "Failed to update category status" }
  }
}

// ===================================================================
// STOCK ASSIGNMENTS ACTIONS
// ===================================================================

/**
 * Get all stock assignments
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
 * Get users for a specific stock model
 */
export async function getUsersForStockModel(modelId: string) {
  try {
    const { data: users, error } = await supabaseAdmin
      .rpc('get_users_for_stock_model', { p_stock_model_id: modelId })

    if (error) {
      console.error("Error fetching users for stock model:", error)
      return []
    }

    return users || []
  } catch (error) {
    console.error("Error in getUsersForStockModel:", error)
    return []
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
      total_value: stats?.reduce((sum, model) => sum + (model.total_value || 0), 0) || 0,
      purchase_price: stats?.reduce((sum, model) => sum + (model.purchase_price || 0), 0) || 0,
    }

    return { stats: stats || [], totals }
  } catch (error) {
    console.error("Error in getStockStatistics:", error)
    return { stats: [], totals: {} }
  }
} 