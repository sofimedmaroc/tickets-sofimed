"use server"

import { supabaseAdmin } from "@/lib/supabase-admin"
import { revalidatePath } from "next/cache"
import { requireStockAdmin } from "@/lib/stock-security"
import type { StockModelDeletionPreview } from "@/lib/stock-types"
import {
  MAX_INITIAL_STOCK_QUANTITY,
  STOCK_CONDITIONS,
  type InitialStockEquipmentInput,
} from "@/lib/stock-types"

type ActionState = {
  error?: string
  success?: boolean
  data?: unknown
} | null

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value)
}

function optionalPrice(formData: FormData, key: string): number | null {
  const raw = formData.get(key)?.toString().trim()
  if (!raw) return null

  const value = Number(raw)
  if (!Number.isFinite(value)) {
    throw new Error("Les prix doivent être des nombres valides.")
  }
  return value
}

function readInitialEquipment(formData: FormData) {
  const rawQuantity = formData.get("initial_quantity")?.toString()
  if (rawQuantity !== null && rawQuantity !== undefined && rawQuantity.trim() === "") {
    throw new Error(`La quantité initiale doit être comprise entre 0 et ${MAX_INITIAL_STOCK_QUANTITY}.`)
  }
  const quantity = rawQuantity === null || rawQuantity === undefined
    ? 0
    : Number(rawQuantity)
  if (
    !Number.isSafeInteger(quantity) ||
    quantity < 0 ||
    quantity > MAX_INITIAL_STOCK_QUANTITY
  ) {
    throw new Error(`La quantité initiale doit être comprise entre 0 et ${MAX_INITIAL_STOCK_QUANTITY}.`)
  }

  let parsedItems: unknown
  try {
    parsedItems = JSON.parse(formData.get("initial_equipment_items")?.toString() || "[]")
  } catch {
    throw new Error("Les informations des équipements initiaux sont invalides.")
  }
  if (!Array.isArray(parsedItems) || parsedItems.length !== quantity) {
    throw new Error("Le nombre de fiches équipement doit correspondre à la quantité initiale.")
  }

  const textFields = [
    "equipment_number",
    "serial_number",
    "imei_1",
    "imei_2",
    "ip_address",
  ] as const
  const items: InitialStockEquipmentInput[] = parsedItems.map((item) => {
    if (!isRecord(item)) {
      throw new Error("Chaque équipement initial doit être une fiche valide.")
    }

    for (const field of textFields) {
      if (item[field] !== undefined && typeof item[field] !== "string") {
        throw new Error("Les identifiants des équipements doivent être du texte.")
      }
    }
    if (
      (item.presence_confirmed !== undefined && typeof item.presence_confirmed !== "boolean") ||
      (item.serial_verified !== undefined && typeof item.serial_verified !== "boolean")
    ) {
      throw new Error("Les confirmations des équipements sont invalides.")
    }

    const rawCondition = item.asset_condition
    const assetCondition = STOCK_CONDITIONS.find((condition) => condition === rawCondition) ?? null
    if (rawCondition !== undefined && rawCondition !== "" && assetCondition === null) {
      throw new Error("L’état physique d’un équipement est invalide.")
    }

    const optionalText = (field: typeof textFields[number]) =>
      typeof item[field] === "string" ? item[field].trim() || null : null
    const serialNumber = optionalText("serial_number")
    const serialVerified = item.serial_verified === true
    if (serialVerified && serialNumber === null) {
      throw new Error("Un numéro de série est requis pour confirmer sa vérification.")
    }

    return {
      equipment_number: optionalText("equipment_number"),
      serial_number: serialNumber,
      imei_1: optionalText("imei_1"),
      imei_2: optionalText("imei_2"),
      ip_address: optionalText("ip_address"),
      asset_condition: assetCondition,
      presence_confirmed: item.presence_confirmed === true,
      serial_verified: serialVerified,
    }
  })

  return { quantity, items }
}

/**
 * Helper function to get current authenticated user ID
 */
// ===================================================================
// STOCK MODELS ACTIONS
// ===================================================================

/**
 * Get all stock models with statistics using direct table queries
 */
export async function getStockModels() {
  try {
    const { data: models, error } = await supabaseAdmin
      .from('stock_models')
      .select(`
        *,
        category:stock_categories(name, description, icon)
      `)
      .order('updated_at', { ascending: false })

    if (error) {
      console.error("Error fetching stock models:", error)
      throw new Error("Impossible de charger les modèles de stock")
    }

    // Get assignment counts for each model
    const { data: assignments, error: assignError } = await supabaseAdmin
      .from('stock_assignments')
      .select('stock_model_id, status, subsidiary, serial_number, imei_1, imei_2')
      .is('deleted_at', null)

    if (assignError) {
      console.error("Error fetching assignments:", assignError)
      throw new Error("Impossible de charger les attributions des modèles")
    }

    // Count assignments per model
    const assignmentCounts = new Map<string, {
      total: number
      active: number
      subsidiaries: Set<string>
      identifiers: Set<string>
    }>()
    for (const assignment of assignments || []) {
      const modelId = assignment.stock_model_id
      if (!modelId) continue
      if (!assignmentCounts.has(modelId)) {
        assignmentCounts.set(modelId, {
          total: 0,
          active: 0,
          subsidiaries: new Set(),
          identifiers: new Set(),
        })
      }
      const counts = assignmentCounts.get(modelId)!
      counts.total += 1
      if (assignment.status === 'assigned') {
        counts.active += 1
      }
      if (assignment.subsidiary) {
        counts.subsidiaries.add(assignment.subsidiary)
      }
      for (const identifier of [assignment.serial_number, assignment.imei_1, assignment.imei_2]) {
        if (identifier) counts.identifiers.add(identifier)
      }
    }

    // Add assignment counts to models
    const modelsWithStats = (models || []).map(model => ({
      ...model,
      category_name: model.category?.name || 'Unknown',
      total_assignments: assignmentCounts.get(model.id)?.total || 0,
      active_assignments: assignmentCounts.get(model.id)?.active || 0,
      subsidiaries: Array.from(assignmentCounts.get(model.id)?.subsidiaries || []),
      assignment_identifiers: Array.from(assignmentCounts.get(model.id)?.identifiers || []),
    }))

    return modelsWithStats
  } catch (error) {
    console.error("Error in getStockModels:", error)
    throw error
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
    const actor = await requireStockAdmin()
    const name = formData.get("name")?.toString().trim()
    const description = formData.get("description")?.toString().trim()
    const categoryId = formData.get("category_id")?.toString()
    const brand = formData.get("brand")?.toString().trim()
    const model = formData.get("model")?.toString().trim()
    const characteristic = formData.get("characteristics")?.toString()
    const internalRef = formData.get("internal_ref")?.toString()
    const purchaseDate = formData.get("purchase_date")?.toString()
    const serviceDate = formData.get("service_date")?.toString()
    const warranty = formData.get("warranty")?.toString()
    const condition = formData.get("condition")?.toString()
    if (!name || !categoryId || !brand || !model) {
      return { error: "Name, category, brand, and model are required" }
    }
    const { quantity, items } = readInitialEquipment(formData)

    // Build specifications JSONB object
    const specifications: Record<string, string | undefined> = {}
    if (internalRef?.trim()) specifications.internal_ref = internalRef.trim()
    if (purchaseDate) specifications.purchase_date = purchaseDate
    if (serviceDate) specifications.service_date = serviceDate
    if (warranty) specifications.warranty = warranty
    if (condition) specifications.condition = condition
    const { data: newModelId, error } = await supabaseAdmin.rpc("create_stock_model_with_equipments", {
      p_name: name,
      p_description: description || null,
      p_category_id: categoryId,
      p_brand: brand,
      p_model: model,
      p_characteristics: characteristic?.trim() || null,
      p_specifications: Object.keys(specifications).length > 0 ? specifications : null,
      p_purchase_price: optionalPrice(formData, "purchase_price"),
      p_sell_price: optionalPrice(formData, "sell_price"),
      p_initial_quantity: quantity,
      p_equipment_items: items,
      p_actor_id: actor.id,
    })

    if (error) {
      console.error("Error creating stock model and initial equipment:", error)
      return { error: error.message }
    }
    if (!newModelId) {
      throw new Error("La création n’a retourné aucun identifiant de modèle.")
    }

    revalidatePath("/dashboard/stock")
    revalidatePath("/dashboard/stock/models")
    revalidatePath("/dashboard/stock/equipments")
    revalidatePath("/dashboard/stock/categories")
    revalidatePath("/dashboard/stock/assignments")
    revalidatePath("/dashboard/stock/history")
    return { success: true, data: newModelId }
    
  } catch (error) {
    console.error("Error in createStockModel:", error)
    return {
      error: error instanceof Error
        ? error.message
        : "Une erreur inattendue a empêché la création du modèle et de ses équipements.",
    }
  }
}

/**
 * Update a stock model
 */
export async function updateStockModel(modelId: string, formData: FormData): Promise<ActionState> {
  try {
    await requireStockAdmin()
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
    const specifications: Record<string, string | undefined> = {}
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
 * Get assignments for a specific stock model with user details
 */
export async function getAssignmentsForStockModel(modelId: string) {
  try {
    const { data: assignments, error } = await supabaseAdmin
      .from('stock_assignments')
      .select(`
        id,
        serial_number,
        status,
        assigned_date,
        profiles:user_id (
          full_name,
          email
        )
      `)
      .eq('stock_model_id', modelId)
      .is('deleted_at', null)
      .order('assigned_date', { ascending: false })

    if (error) {
      console.error("Error fetching assignments for stock model:", error)
      return []
    }

    // Flatten the data structure
    return (assignments || []).map((assignment) => {
      const profile = Array.isArray(assignment.profiles) ? assignment.profiles[0] : assignment.profiles
      return {
      id: assignment.id,
      serial_number: assignment.serial_number,
      status: assignment.status,
      assigned_date: assignment.assigned_date,
      full_name: profile?.full_name || 'N/A',
      email: profile?.email || 'N/A',
      }
    })
  } catch (error) {
    console.error("Error in getAssignmentsForStockModel:", error)
    return []
  }
}

function isUuid(value: string): boolean {
  return /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(value)
}

export async function getStockModelDeletionPreview(modelId: string): Promise<{
  data?: StockModelDeletionPreview
  error?: string
}> {
  try {
    await requireStockAdmin()
    if (!isUuid(modelId)) return { error: "Référence de modèle invalide." }

    const { data: model, error: modelError } = await supabaseAdmin
      .from("stock_models")
      .select("id, name, category:stock_categories(name)")
      .eq("id", modelId)
      .single()
    if (modelError || !model) {
      console.error("Error fetching stock model deletion preview:", modelError)
      return { error: modelError?.message || "Modèle introuvable." }
    }

    const assignments: StockModelDeletionPreview["assignments"] = []
    for (let offset = 0; ; offset += 500) {
      const { data, error } = await supabaseAdmin
        .from("stock_assignments")
        .select(`
          id, status, serial_number, imei_1, imei_2, assigned_date,
          ended_at, equipment_id, archive_return_status,
          profiles:user_id (full_name)
        `)
        .eq("stock_model_id", modelId)
        .is("deleted_at", null)
        .order("assigned_date", { ascending: false })
        .order("id")
        .range(offset, offset + 499)

      if (error || !data) {
        console.error("Error fetching model assignment deletion preview:", error)
        return {
          error: error?.code === "42703" || error?.code === "PGRST204"
            ? "La migration de suppression sécurisée du Stock doit d’abord être appliquée."
            : error?.message || "Impossible de charger toutes les attributions du modèle.",
        }
      }

      assignments.push(...data.map((assignment) => {
        const profile = Array.isArray(assignment.profiles)
          ? assignment.profiles[0]
          : assignment.profiles
        const isActive = assignment.status === "assigned" && assignment.ended_at === null
        return {
          id: assignment.id,
          fullName: profile?.full_name ?? null,
          equipmentNumber: null,
          serialNumber: assignment.serial_number?.trim() || null,
          imei1: assignment.imei_1?.trim() || null,
          imei2: assignment.imei_2?.trim() || null,
          assignedDate: assignment.assigned_date,
          status: assignment.status,
          isActive,
          requiresReconciliation:
            !isActive && (
              assignment.archive_return_status === "pending" ||
              (assignment.equipment_id !== null && assignment.ended_at === null)
            ),
          equipmentId: assignment.equipment_id,
        }
      }))
      if (data.length < 500) break
    }

    const assignmentEquipmentIds = [...new Set(
      assignments.map((assignment) => assignment.equipmentId).filter((id): id is string => Boolean(id)),
    )]
    const equipmentById = new Map<string, {
      equipment_number: string | null
      serial_number: string | null
      imei_1: string | null
      imei_2: string | null
    }>()
    for (let offset = 0; offset < assignmentEquipmentIds.length; offset += 500) {
      const { data, error } = await supabaseAdmin
        .from("stock_equipments")
        .select("id, equipment_number, serial_number, imei_1, imei_2")
        .in("id", assignmentEquipmentIds.slice(offset, offset + 500))
      if (error || !data) {
        console.error("Error loading assignment equipment identifiers:", error)
        return { error: error?.message || "Impossible de charger les identifiants physiques." }
      }
      for (const equipment of data) equipmentById.set(equipment.id, equipment)
    }

    for (const assignment of assignments) {
      const equipment = assignment.equipmentId ? equipmentById.get(assignment.equipmentId) : undefined
      assignment.equipmentNumber = equipment?.equipment_number?.trim() || null
      assignment.serialNumber ||= equipment?.serial_number?.trim() || null
      assignment.imei1 ||= equipment?.imei_1?.trim() || null
      assignment.imei2 ||= equipment?.imei_2?.trim() || null
    }

    const physicalEquipmentById = new Map<string, StockModelDeletionPreview["physicalEquipments"][number]>()
    let physicalEquipmentCount = 0
    let legacyEquipmentReferenceCount = 0
    for (const [field, reference] of [
      ["model_id", "current_model"],
      ["legacy_model_id", "legacy_model"],
    ] as const) {
      for (let offset = 0; ; offset += 500) {
        const { data, error } = await supabaseAdmin
          .from("stock_equipments")
          .select("id, equipment_number, serial_number, imei_1, imei_2, operational_status, location")
          .eq(field, modelId)
          .order("id")
          .range(offset, offset + 499)
        if (error || !data) {
          console.error("Error checking model equipment dependencies:", error)
          return {
            error: error?.message || "Impossible de vérifier les équipements dépendants.",
          }
        }

        if (reference === "current_model") physicalEquipmentCount += data.length
        else legacyEquipmentReferenceCount += data.length

        for (const equipment of data) {
          const current = physicalEquipmentById.get(equipment.id)
          if (current) {
            current.references.push(reference)
          } else {
            physicalEquipmentById.set(equipment.id, {
              id: equipment.id,
              equipmentNumber: equipment.equipment_number,
              serialNumber: equipment.serial_number,
              imei1: equipment.imei_1,
              imei2: equipment.imei_2,
              operationalStatus: equipment.operational_status,
              location: equipment.location,
              references: [reference],
            })
          }
        }
        if (data.length < 500) break
      }
    }

    const category = Array.isArray(model.category) ? model.category[0] : model.category
    return {
      data: {
        model: {
          id: model.id,
          name: model.name,
          categoryName: category?.name ?? null,
        },
        assignments,
        physicalEquipments: [...physicalEquipmentById.values()],
        physicalEquipmentCount,
        legacyEquipmentReferenceCount,
      },
    }
  } catch (error) {
    console.error("Error in getStockModelDeletionPreview:", error)
    return { error: error instanceof Error ? error.message : "Impossible de charger les dépendances du modèle." }
  }
}

export async function deleteStockAssignmentWithAudit(input: {
  assignmentId: string
  physicalReturnConfirmed: boolean
  returnCondition?: string
  newStatus?: string
  location?: string
}): Promise<ActionState> {
  try {
    const actor = await requireStockAdmin()
    if (!isUuid(input.assignmentId)) return { error: "Référence d’attribution invalide." }

    const { error } = await supabaseAdmin.rpc("delete_stock_assignment_with_audit", {
      p_assignment_id: input.assignmentId,
      p_physical_return_confirmed: input.physicalReturnConfirmed,
      p_return_condition: input.returnCondition || null,
      p_new_status: input.newStatus || null,
      p_location: input.location || null,
      p_actor_id: actor.id,
    })
    if (error) {
      console.error("Error deleting stock assignment with retained audit:", error)
      if (/no linked physical equipment and is awaiting reconciliation/i.test(error.message)) {
        return {
          error: "Cette affectation historique n’est liée à aucun équipement physique. Rapprochez-la avec un équipement vérifié avant d’enregistrer une restitution ou de la supprimer. Aucun changement de stock n’a été effectué.",
        }
      }
      return { error: error.message }
    }

    revalidatePath("/dashboard/stock")
    revalidatePath("/dashboard/stock/models")
    revalidatePath("/dashboard/stock/equipments")
    revalidatePath("/dashboard/stock/assignments")
    revalidatePath("/dashboard/stock/assignments/archived")
    revalidatePath("/dashboard/stock/history")
    return { success: true }
  } catch (error) {
    console.error("Error in deleteStockAssignmentWithAudit:", error)
    return { error: error instanceof Error ? error.message : "Impossible de supprimer cette attribution." }
  }
}

/**
 * Delete a stock model
 */
export async function deleteStockModel(modelId: string): Promise<ActionState> {
  try {
    const actor = await requireStockAdmin()
    if (!isUuid(modelId)) return { error: "Référence de modèle invalide." }

    const { error } = await supabaseAdmin.rpc("delete_stock_model_if_unused", {
      p_model_id: modelId,
      p_actor_id: actor.id,
    })
    if (error) {
      console.error("Error deleting stock model with dependency checks:", error)
      return { error: error.message }
    }

    revalidatePath("/dashboard/stock")
    revalidatePath("/dashboard/stock/models")
    revalidatePath("/dashboard/stock/equipments")
    revalidatePath("/dashboard/stock/assignments")
    revalidatePath("/dashboard/stock/history")
    return { success: true }
  } catch (error) {
    console.error("Error in deleteStockModel:", error)
    return { error: error instanceof Error ? error.message : "Impossible de supprimer le modèle." }
  }
}

/**
 * Toggle stock model status (active/inactive)
 */
export async function toggleStockModelStatus(modelId: string): Promise<ActionState> {
  try {
    await requireStockAdmin()
    // Get current status
    const { data: model, error: fetchError } = await supabaseAdmin
      .from('stock_models')
      .select('is_active')
      .eq('id', modelId)
      .single()

    if (fetchError) {
      console.error("Error fetching model:", fetchError)
      return { error: fetchError.message }
    }

    const newStatus = !model.is_active

    const { error } = await supabaseAdmin
      .from('stock_models')
      .update({ is_active: newStatus })
      .eq('id', modelId)

    if (error) {
      console.error("Error updating model status:", error)
      return { error: error.message }
    }

    revalidatePath("/dashboard/stock")
    revalidatePath("/dashboard/stock/models")
    return { success: true }
    
  } catch (error) {
    console.error("Error in toggleStockModelStatus:", error)
    return { error: "Failed to update model status" }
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
    await requireStockAdmin()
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
    await requireStockAdmin()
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
  void state
  void formData
  return {
    error: "Création d'affectation désactivée dans l'ancien flux. Sélectionnez un équipement physique depuis le nouveau module Stock.",
  }
  /*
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
  */
}

/**
 * Update stock assignment status
 */
export async function updateStockAssignmentStatus(assignmentId: string, status: string): Promise<ActionState> {
  void assignmentId
  void status
  return {
    error: "Mise à jour directe d'une affectation désactivée. Utilisez les fonctions de restitution et réaffectation.",
  }
  /*
  try {
    const updateData: { status: string; returned_date?: string } = { status }
    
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
  */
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
 * Get stock statistics using direct table queries (consistent with categories page)
 */
export async function getStockStatistics() {
  try {
    // Fetch categories
    const { data: categories, error: catErr } = await supabaseAdmin
      .from('stock_categories')
      .select('id, name')
      .order('name')

    if (catErr) {
      console.error('Error fetching categories:', catErr)
      return { stats: [], totals: {} }
    }

    // Fetch models grouped by category
    const { data: models, error: modelErr } = await supabaseAdmin
      .from('stock_models')
      .select('id, category_id')

    if (modelErr) {
      console.error('Error fetching models:', modelErr)
      return { stats: [], totals: {} }
    }

    // Fetch assignments joined to models to count active per category
    const { data: assignments, error: asgErr } = await supabaseAdmin
      .from('stock_assignments')
      .select('id, status, stock_model_id')
      .is('deleted_at', null)

    if (asgErr) {
      console.error('Error fetching assignments:', asgErr)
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

    // Calculate totals
    const totalModels = models?.length || 0
    const totalAssignments = assignments?.length || 0
    const activeAssignments = assignments?.filter(a => a.status === 'assigned').length || 0

    const totals = {
      total_models: totalModels,
      total_assignments: totalAssignments,
      active_assignments: activeAssignments,
      total_value: 0, // Will be calculated if needed
      purchase_price: 0, // Will be calculated if needed
    }

    // Create stats array with category breakdown
    const stats = (categories || []).map((c) => ({
      id: c.id,
      category_name: c.name,
      total_models: modelCountByCategory.get(c.id) || 0,
      active_assignments: assignedCountByCategory.get(c.id) || 0,
      total_assignments: assignedCountByCategory.get(c.id) || 0, // For now, same as active
    }))

    return { stats, totals }
  } catch (error) {
    console.error("Error in getStockStatistics:", error)
    return { stats: [], totals: {} }
  }
}