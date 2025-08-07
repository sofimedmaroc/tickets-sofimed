"use server"

import { supabaseAdmin } from "@/lib/supabase-admin"
import { revalidatePath } from "next/cache"
import { getCurrentUserId } from "../../tickets/_actions"

type ActionState = {
  error?: string
  success?: boolean
  data?: any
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
      return []
    }
    return categories || []
  } catch (error) {
    console.error("Error in getStockCategories:", error)
    return []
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
    const userId = await getCurrentUserId()
    if (!userId) {
      return { error: "User not authenticated" }
    }

    const name = formData.get('name') as string
    const description = formData.get('description') as string
    const icon = formData.get('icon') as string
    const is_active = formData.get('is_active') === 'true'

    if (!name) {
      return { error: "Name is required" }
    }

    const { data, error } = await supabaseAdmin
      .from('stock_categories')
      .update({
        name,
        description,
        icon,
        is_active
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
      return { error: "Cannot delete category that is being used by stock models" }
    }

    const { error } = await supabaseAdmin
      .from('stock_categories')
      .delete()
      .eq('id', categoryId)

    if (error) {
      console.error("Error deleting stock category:", error)
      return { error: error.message }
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
    const { data: stats, error } = await supabaseAdmin
      .rpc('get_category_statistics')

    if (error) {
      console.error("Error fetching category statistics:", error)
      return { totals: {} }
    }
    return { totals: stats }
  } catch (error) {
    console.error("Error in getCategoryStatistics:", error)
    return { totals: {} }
  }
} 