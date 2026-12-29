"use server"

import { supabaseAdmin } from "@/lib/supabase-admin"
import { revalidatePath } from "next/cache"
import { getCurrentUserId } from "../../tickets/_actions"
import { requireStockAdmin } from "@/lib/stock-security"

type ActionState = {
  error?: string
  success?: boolean
  data?: Record<string, unknown>
} | null

// Helper function to get current user ID


// Get all stock categories
export async function getStockCategories() {
  try {
    const { data: categories, error } = await supabaseAdmin
      .from('stock_categories')
      .select('*')
      .order('name')

    if (error) {
      console.error("Error fetching stock categories:", error)
      throw new Error("Impossible de charger les catégories.")
    }
    if (categories === null) throw new Error("La réponse des catégories est indisponible.")
    return categories
  } catch (error) {
    console.error("Error in getStockCategories:", error)
    throw error
  }
}

// Get categories with model and assigned counts
export async function getStockCategoriesWithStats() {
  try {
    // Fetch categories
    const { data: categories, error: catErr } = await supabaseAdmin
      .from('stock_categories')
      .select('id, name, description, icon, is_active, created_at, updated_at')
      .order('name')

    if (catErr) {
      console.error('Error fetching categories:', catErr)
      throw new Error("Impossible de charger les catégories.")
    }

    // Fetch models grouped by category
    const { data: models, error: modelErr } = await supabaseAdmin
      .from('stock_models')
      .select('id, category_id')

    if (modelErr) {
      console.error('Error fetching models:', modelErr)
      throw new Error("Impossible de calculer les statistiques des catégories.")
    }

    // Fetch assignments joined to models to count active per category
    const { data: assignments, error: asgErr } = await supabaseAdmin
      .from('stock_assignments')
      .select('id, status, stock_model_id')
      .is('deleted_at', null)

    if (asgErr) {
      console.error('Error fetching assignments:', asgErr)
      throw new Error("Impossible de calculer les affectations par catégorie.")
    }

    const modelToCategory = new Map<string, string>()
    for (const m of models || []) {
      if (m.id && m.category_id) modelToCategory.set(m.id, m.category_id)
    }

    const modelCountByCategory = new Map<string, number>()
    for (const m of models || []) {
      const cid = m.category_id
      if (!cid) continue
      modelCountByCategory.set(cid, (modelCountByCategory.get(cid) || 0) + 1)
    }

    const assignedCountByCategory = new Map<string, number>()
    for (const a of assignments || []) {
      if (!a.status || a.status !== 'assigned') continue
      const cid = modelToCategory.get(String(a.stock_model_id))
      if (!cid) continue
      assignedCountByCategory.set(cid, (assignedCountByCategory.get(cid) || 0) + 1)
    }

    return (categories || []).map((c) => ({
      ...c,
      model_count: modelCountByCategory.get(c.id) || 0,
      assigned_count: assignedCountByCategory.get(c.id) || 0,
    }))
  } catch (error) {
    console.error('Error in getStockCategoriesWithStats:', error)
    throw error
  }
}

// Get a single stock category
export async function getStockCategory(categoryId: string) {
  try {
    const { data: category, error } = await supabaseAdmin
      .from('stock_categories')
      .select('*')
      .eq('id', categoryId)
      .single()

    if (error) {
      console.error("Error fetching stock category:", error)
      return null
    }
    return category
  } catch (error) {
    console.error("Error in getStockCategory:", error)
    return null
  }
}

// Create a new stock category
export async function createStockCategory(state: ActionState, formData: FormData): Promise<ActionState> {
  try {
    await requireStockAdmin()
    const currentUserId = await getCurrentUserId()
    if (!currentUserId) {
      return { error: "Authentication required" }
    }


    const name = formData.get('name') as string
    const description = formData.get('description') as string
    const icon = formData.get('icon') as string

    if (!name) {
      return { error: "Name is required" }
    }

    const { data, error } = await supabaseAdmin
      .from('stock_categories')
      .insert({
        name,
        description,
        icon,
        is_active: true
      })
      .select()
      .single()

    if (error) {
      console.error("Error creating stock category:", error)
      return { error: error.message }
    }

    revalidatePath('/dashboard/stock/categories')
    return { success: true, data }
  } catch (error) {
    console.error("Error in createStockCategory:", error)
    return { error: "Failed to create category" }
  }
}

// Update a stock category
export async function updateStockCategory(categoryId: string, formData: FormData): Promise<ActionState> {
  try {
    await requireStockAdmin()
    const userId = await getCurrentUserId()
    if (!userId) {
      return { error: "User not authenticated" }
    }

    const name = (formData.get('name') as string | null)?.trim()
    const description = formData.get('description') as string
    const icon = formData.get('icon') as string
    const status = formData.get('is_active')

    if (!name) {
      return { error: "Le nom de la catégorie est obligatoire." }
    }
    if (status !== 'true' && status !== 'false') {
      return { error: "Le statut de la catégorie est invalide." }
    }

    const { data, error } = await supabaseAdmin
      .from('stock_categories')
      .update({
        name,
        description,
        icon,
        is_active: status === 'true'
      })
      .eq('id', categoryId)
      .select()
      .single()

    if (error) {
      console.error("Error updating stock category:", error)
      return { error: error.message }
    }

    revalidatePath('/dashboard/stock/categories')
    return { success: true, data }
  } catch (error) {
    console.error("Error in updateStockCategory:", error)
    return { error: "Failed to update category" }
  }
}

// Delete a stock category
export async function deleteStockCategory(categoryId: string): Promise<ActionState> {
  try {
    await requireStockAdmin()
    const userId = await getCurrentUserId()
    if (!userId) {
      return { error: "User not authenticated" }
    }

    // Check if category is being used by any stock models
    const { data: models, error: modelsError } = await supabaseAdmin
      .from('stock_models')
      .select('id')
      .eq('category_id', categoryId)
      .limit(1)

    if (modelsError) {
      console.error("Error checking category usage:", modelsError)
      return { error: "Failed to check category usage" }
    }

    if (models && models.length > 0) {
      return { error: "Impossible de supprimer cette catégorie : elle est utilisée par des modèles de stock." }
    }

    const { data, error } = await supabaseAdmin
      .from('stock_categories')
      .delete()
      .eq('id', categoryId)
      .select('id')
      .maybeSingle()

    if (error) {
      console.error("Error deleting stock category:", error)
      if (error.code === '23503') {
        return { error: "Impossible de supprimer cette catégorie : elle est utilisée par des modèles de stock." }
      }
      return { error: error.message }
    }
    if (!data) {
      return { error: "Cette catégorie n'existe plus." }
    }

    revalidatePath('/dashboard/stock/categories')
    return { success: true }
  } catch (error) {
    console.error("Error in deleteStockCategory:", error)
    return { error: "Failed to delete category" }
  }
}

// Toggle category status
export async function toggleStockCategoryStatus(categoryId: string): Promise<ActionState> {
  try {
    await requireStockAdmin()
    const userId = await getCurrentUserId()
    if (!userId) {
      return { error: "User not authenticated" }
    }

    // Get current status
    const { data: category, error: fetchError } = await supabaseAdmin
      .from('stock_categories')
      .select('is_active')
      .eq('id', categoryId)
      .single()

    if (fetchError) {
      console.error("Error fetching category status:", fetchError)
      return { error: fetchError.message }
    }

    const newStatus = !category.is_active

    const { data, error } = await supabaseAdmin
      .from('stock_categories')
      .update({ is_active: newStatus })
      .eq('id', categoryId)
      .select()
      .single()

    if (error) {
      console.error("Error toggling category status:", error)
      return { error: error.message }
    }

    revalidatePath('/dashboard/stock/categories')
    return { success: true, data }
  } catch (error) {
    console.error("Error in toggleStockCategoryStatus:", error)
    return { error: "Failed to toggle category status" }
  }
}

// Get category statistics
export async function getCategoryStatistics() {
  try {
    const { data: models, error } = await supabaseAdmin
      .from('stock_models')
      .select('purchase_price, is_active')

    if (error) {
      console.error("Error fetching category statistics:", error.message)
      throw new Error("Impossible de calculer les statistiques des catégories.")
    }

    const totalValue = (models || []).reduce(
      (sum, model) => sum + (model.is_active ? Number(model.purchase_price) || 0 : 0),
      0
    )

    return { totals: { total_models: models?.length || 0, total_value: totalValue } }
  } catch (error) {
    console.error("Error in getCategoryStatistics:", error)
    throw error
  }
}
