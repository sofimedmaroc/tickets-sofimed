import "server-only"

import { getCurrentUserProfile } from "@/app/dashboard/_actions"
import { supabaseAdmin } from "@/lib/supabase-admin"
import {
  countAttributionOperations,
  getLegacyEquipmentStatus,
  isEquipmentAvailable,
  isLegacyAssignmentActive,
  isLegacyEquipmentAvailable,
} from "@/lib/stock-rules"
import type {
  StockAssignmentDetails,
  StockEquipment,
  StockEquipmentDetails,
  StockModel,
  StockModelSummary,
  StockMovementDetails,
  StockOperationalStatus,
  StockOverview,
} from "@/lib/stock-types"

const STOCK_READ_PAGE_SIZE = 500

function unwrapError(error: { message?: string } | null, fallback: string): Error {
  return new Error(error?.message || fallback)
}

async function readAllRows<T>(
  loadPage: (from: number, to: number) => PromiseLike<{
    data: T[] | null
    error: { message: string } | null
  }>,
  failureMessage: string,
): Promise<T[]> {
  const rows: T[] = []
  for (let offset = 0; ; offset += STOCK_READ_PAGE_SIZE) {
    const { data, error } = await loadPage(offset, offset + STOCK_READ_PAGE_SIZE - 1)
    if (error) throw unwrapError(error, failureMessage)
    const page = data || []
    rows.push(...page)
    if (page.length < STOCK_READ_PAGE_SIZE) return rows
  }
}


async function requireAdminActor() {
  const profile = await getCurrentUserProfile()

  if (!profile || profile.is_active !== true || profile.role !== "admin") {
    throw new Error("Cette opération est réservée aux administrateurs actifs.")
  }

  return profile
}

async function loadReferenceData() {
  const [modelsResult, categoriesResult, subsidiariesResult, usersResult] = await Promise.all([
    supabaseAdmin
      .from("stock_models")
      .select("*, category:stock_categories(name, icon)")
      .order("name"),
    supabaseAdmin.from("stock_categories").select("id, name, description, icon, is_active").order("name"),
    supabaseAdmin.from("subsidiaries").select("id, name").order("name"),
    supabaseAdmin
      .from("profiles")
      .select("id, full_name, email, department, subsidiary, is_active")
      .eq("is_active", true)
      .order("full_name"),
  ])

  if (modelsResult.error) throw unwrapError(modelsResult.error, "Impossible de charger les modèles.")
  if (categoriesResult.error) throw unwrapError(categoriesResult.error, "Impossible de charger les catégories.")
  if (subsidiariesResult.error) throw unwrapError(subsidiariesResult.error, "Impossible de charger les filiales.")
  if (usersResult.error) throw unwrapError(usersResult.error, "Impossible de charger les collaborateurs.")

  return {
    models: (modelsResult.data || []) as unknown as StockModel[],
    categories: categoriesResult.data || [],
    subsidiaries: subsidiariesResult.data || [],
    users: usersResult.data || [],
  }
}

export async function getStockReferences() {
  return loadReferenceData()
}

export async function getStockModelSummaries(): Promise<StockModelSummary[]> {
  const [{ models }, equipmentResult, assignmentsResult] = await Promise.all([
    loadReferenceData(),
    readAllRows((from, to) => supabaseAdmin
      .from("stock_equipments")
      .select("id, model_id, operational_status, presence_confirmed, asset_condition, deactivated_at")
      .order("id")
      .range(from, to), "Impossible de charger les équipements."),
    readAllRows((from, to) => supabaseAdmin
      .from("stock_assignments")
      .select("stock_model_id, equipment_id, status, ended_at, condition")
      .order("id")
      .range(from, to), "Impossible de charger les affectations."),
  ])
  const equipment = equipmentResult
  const assignments = assignmentsResult

  return models.map((model) => {
    const modelEquipment = equipment.filter((item) => item.model_id === model.id)
    const modelAssignments = assignments.filter((item) => item.stock_model_id === model.id)
    const unresolvedAssignments = modelAssignments.filter((item) => item.equipment_id === null)
    const activeAssignmentEquipmentIds = new Set(
      modelAssignments
        .filter((item) => item.equipment_id !== null && isLegacyAssignmentActive(item))
        .map((item) => item.equipment_id as string)
    )

    return {
      ...model,
      equipmentCount: modelEquipment.length + unresolvedAssignments.length,
      assignedCount:
        modelEquipment.filter((item) =>
          item.operational_status === "assigned" || activeAssignmentEquipmentIds.has(item.id)
        ).length +
        unresolvedAssignments.filter(isLegacyAssignmentActive).length,
      availableCount:
        modelEquipment.filter((item) =>
        isEquipmentAvailable(item, activeAssignmentEquipmentIds)
        ).length +
        unresolvedAssignments.filter(isLegacyEquipmentAvailable).length,
      maintenanceCount:
        modelEquipment.filter((item) => item.operational_status === "maintenance").length +
        unresolvedAssignments.filter((item) => item.status === "maintenance").length,
      retiredCount:
        modelEquipment.filter((item) =>
          item.operational_status === "retired" || item.operational_status === "out_of_service"
        ).length,
      unresolvedLegacyCount: unresolvedAssignments.length,
    }
  })
}

export async function getStockOverview(): Promise<StockOverview> {
  const [models, equipment, assignments, movements, categories, subsidiaries] =
    await Promise.all([
      readAllRows((from, to) => supabaseAdmin.from("stock_models").select("id, is_active, category_id").order("id").range(from, to), "Impossible de charger les modèles."),
      readAllRows((from, to) => supabaseAdmin
        .from("stock_equipments")
        .select("id, model_id, operational_status, presence_confirmed, asset_condition, deactivated_at, subsidiary_id, reconciliation_status")
        .order("id")
        .range(from, to), "Impossible de charger les équipements."),
      readAllRows((from, to) => supabaseAdmin
        .from("stock_assignments")
        .select("id, equipment_id, status, ended_at, stock_model_id, condition, subsidiary")
        .order("id")
        .range(from, to), "Impossible de charger les affectations."),
      readAllRows((from, to) => supabaseAdmin.from("stock_movements").select("id, movement_type, assignment_id").order("id").range(from, to), "Impossible de charger les mouvements."),
      readAllRows((from, to) => supabaseAdmin.from("stock_categories").select("id, name").order("id").range(from, to), "Impossible de charger les catégories."),
      readAllRows((from, to) => supabaseAdmin.from("subsidiaries").select("id, name").order("id").range(from, to), "Impossible de charger les filiales."),
    ])
  const statuses = new Set<StockOperationalStatus>([
    "unconfirmed",
    "available",
    "assigned",
    "maintenance",
    "out_of_service",
    "retired",
    "lost",
  ])

  const activeAssignmentIds = new Set(
    assignments
      .filter((assignment) =>
        assignment.equipment_id !== null &&
        isLegacyAssignmentActive(assignment)
      )
      .map((assignment) => assignment.equipment_id)
  )

  const unresolvedAssignments = assignments.filter(
    (assignment) => assignment.equipment_id === null
  )
  const availablePhysicalEquipment = equipment.filter((item) =>
    isEquipmentAvailable(item as StockEquipment, activeAssignmentIds)
  )
  const availablePhysicalIds = new Set(
    availablePhysicalEquipment.map((item) => item.id)
  )
  const physicalItems = equipment.map((item) => ({
    id: item.id,
    modelId: item.model_id,
    status:
      activeAssignmentIds.has(item.id) || item.operational_status === "assigned"
        ? "assigned" as StockOperationalStatus
        : item.operational_status === "available"
          ? availablePhysicalIds.has(item.id)
            ? "available" as StockOperationalStatus
            : "unconfirmed" as StockOperationalStatus
          : item.operational_status,
    subsidiaryId: item.subsidiary_id,
    subsidiaryName: null as string | null,
  }))
  const legacyItems = unresolvedAssignments.map((assignment) => ({
    id: assignment.id,
    modelId: assignment.stock_model_id,
    status:
      assignment.status === "assigned"
        ? isLegacyAssignmentActive(assignment)
          ? "assigned" as StockOperationalStatus
          : "unconfirmed" as StockOperationalStatus
        : assignment.status === "returned"
          ? isLegacyEquipmentAvailable(assignment)
            ? "available" as StockOperationalStatus
            : "unconfirmed" as StockOperationalStatus
          : getLegacyEquipmentStatus(assignment.status),
    subsidiaryId: null as string | null,
    subsidiaryName: assignment.subsidiary,
  }))
  const inventoryItems = [...physicalItems, ...legacyItems]
  const subsidiaryByNormalizedName = new Map(
    subsidiaries.map((subsidiary) => [
      subsidiary.name.trim().toLocaleLowerCase("fr"),
      subsidiary.id,
    ])
  )

  return {
    activeModels: models.filter((model) => model.is_active === true).length,
    activeAssignments: inventoryItems.filter((item) => item.status === "assigned").length,
    availableEquipments: inventoryItems.filter((item) => item.status === "available").length,
    attributionOperations: countAttributionOperations(movements, assignments),
    physicalEquipments: inventoryItems.length,
    legacyAssignments: assignments.length,
    linkedAssignments: assignments.filter((assignment) => assignment.equipment_id !== null).length,
    unresolvedAssignments: unresolvedAssignments.length,
    pendingReconciliation: equipment.filter((item) =>
      item.reconciliation_status === "unresolved" || item.reconciliation_status === "candidate"
    ).length,
    categoryDistribution: categories.map((category) => {
      const modelIds = new Set(models.filter((model) => model.category_id === category.id).map((model) => model.id))
      const items = inventoryItems.filter((item) => modelIds.has(item.modelId))
      return {
        categoryId: category.id,
        categoryName: category.name,
        equipmentCount: items.length,
        activeCount: items.filter((item) => item.status === "assigned").length,
        availableCount: items.filter((item) => item.status === "available").length,
      }
    }),
    statusDistribution: Array.from(statuses, (status) => ({
      status,
      count: inventoryItems.filter((item) => item.status === status).length,
    })),
    subsidiaryDistribution: subsidiaries.map((subsidiary) => ({
      subsidiaryId: subsidiary.id,
      name: subsidiary.name,
      count: inventoryItems.filter((item) =>
        item.subsidiaryId === subsidiary.id ||
        (
          item.subsidiaryId === null &&
          item.subsidiaryName !== null &&
          subsidiaryByNormalizedName.get(
            item.subsidiaryName.trim().toLocaleLowerCase("fr")
          ) === subsidiary.id
        )
      ).length,
    })),
  }
}

export async function getStockEquipments(): Promise<StockEquipmentDetails[]> {
  const [models, equipmentResult, assignmentsResult, usersResult, subsidiariesResult] = await Promise.all([
    getStockModelSummaries(),
    readAllRows((from, to) => supabaseAdmin.from("stock_equipments").select("*").order("created_at", { ascending: false }).order("id").range(from, to), "Impossible de charger le parc."),
    readAllRows((from, to) => supabaseAdmin
      .from("stock_assignments")
      .select("*")
      .not("equipment_id", "is", null)
      .order("assigned_date", { ascending: false })
      .order("id")
      .range(from, to), "Impossible de charger les affectations."),
    readAllRows((from, to) => supabaseAdmin.from("profiles").select("id, full_name, email, department, subsidiary").order("id").range(from, to), "Impossible de charger les collaborateurs."),
    readAllRows((from, to) => supabaseAdmin.from("subsidiaries").select("id, name").order("id").range(from, to), "Impossible de charger les filiales."),
  ])

  const assignments = assignmentsResult
  const users = usersResult
  const subsidiaries = subsidiariesResult
  const modelMap = new Map(models.map((model) => [model.id, model]))

  return equipmentResult.map((equipment) => {
    const activeAssignment = assignments.find((assignment) =>
      assignment.equipment_id === equipment.id &&
      assignment.ended_at === null &&
      assignment.status === "assigned"
    )
    const model = modelMap.get(equipment.model_id)
    if (!model) throw new Error(`Modèle introuvable pour l'équipement ${equipment.id}.`)

    return {
      ...(equipment as StockEquipment),
      model,
      subsidiary: subsidiaries.find((item) => item.id === equipment.subsidiary_id) || null,
      activeAssignment: activeAssignment
        ? {
            ...activeAssignment,
            collaborator: users.find((user) => user.id === activeAssignment.user_id) || null,
          } as StockEquipmentDetails["activeAssignment"]
        : null,
    }
  })
}

export async function getStockAssignments(): Promise<StockAssignmentDetails[]> {
  const [models, assignmentsResult, equipmentResult, usersResult] = await Promise.all([
    loadReferenceData().then((data) => data.models),
    readAllRows((from, to) => supabaseAdmin.from("stock_assignments").select("*").order("assigned_date", { ascending: false }).order("id").range(from, to), "Impossible de charger les affectations."),
    readAllRows((from, to) => supabaseAdmin.from("stock_equipments").select("*").order("id").range(from, to), "Impossible de charger les équipements."),
    readAllRows((from, to) => supabaseAdmin.from("profiles").select("id, full_name, email, department, subsidiary").order("id").range(from, to), "Impossible de charger les collaborateurs."),
  ])

  const equipment = equipmentResult
  const users = usersResult

  return assignmentsResult.map((assignment) => ({
    ...assignment,
    equipment: equipment.find((item) => item.id === assignment.equipment_id) || null,
    model: models.find((item) => item.id === assignment.stock_model_id) || null,
    collaborator: users.find((item) => item.id === assignment.user_id) || null,
  })) as StockAssignmentDetails[]
}

export async function getStockMovements(): Promise<StockMovementDetails[]> {
  const [movementsResult, equipmentResult, usersResult, modelsResult] = await Promise.all([
    readAllRows((from, to) => supabaseAdmin.from("stock_movements").select("*").order("occurred_at", { ascending: false }).order("id").range(from, to), "Impossible de charger les mouvements."),
    readAllRows((from, to) => supabaseAdmin.from("stock_equipments").select("*").order("id").range(from, to), "Impossible de charger les équipements."),
    readAllRows((from, to) => supabaseAdmin.from("profiles").select("id, full_name, email").order("id").range(from, to), "Impossible de charger les utilisateurs."),
    readAllRows((from, to) => supabaseAdmin.from("stock_models").select("id, name, brand, model, model_number").order("id").range(from, to), "Impossible de charger les modèles."),
  ])

  const equipment = equipmentResult
  const users = usersResult
  const models = modelsResult
  const modelById = new Map(models.map((model) => [model.id, model]))

  return movementsResult.map((movement) => {
    const item = equipment.find((equipmentItem) => equipmentItem.id === movement.equipment_id) || null
    return {
      ...movement,
      equipment: item,
      actor: users.find((user) => user.id === movement.actor_id) || null,
      collaborator: users.find((user) => user.id === movement.collaborator_id) || null,
      model: item ? modelById.get(item.model_id) || null : null,
    }
  }) as StockMovementDetails[]
}

export async function createPhysicalEquipment(input: {
  modelId: string
  equipmentNumber?: string
  serialNumber?: string
  imei1?: string
  imei2?: string
  ipAddress?: string
  condition?: string
  status: StockOperationalStatus
  presenceConfirmed: boolean
  serialVerified: boolean
  subsidiaryId?: string
  location?: string
  acquisitionDate?: string
  comment?: string
}) {
  const actor = await requireAdminActor()
  const { data, error } = await supabaseAdmin.rpc("create_stock_equipment", {
    p_model_id: input.modelId,
    p_equipment_number: input.equipmentNumber || null,
    p_serial_number: input.serialNumber || null,
    p_imei_1: input.imei1 || null,
    p_imei_2: input.imei2 || null,
    p_ip_address: input.ipAddress || null,
    p_asset_condition: input.condition || null,
    p_operational_status: input.status,
    p_presence_confirmed: input.presenceConfirmed,
    p_serial_verified: input.serialVerified,
    p_subsidiary_id: input.subsidiaryId || null,
    p_location: input.location || null,
    p_acquisition_date: input.acquisitionDate || null,
    p_comment: input.comment || null,
    p_actor_id: actor.id,
  })

  if (error) throw unwrapError(error, "Impossible de créer l'équipement.")
  return data as string
}

export async function assignPhysicalEquipment(input: {
  equipmentId: string
  collaboratorId: string
  subsidiaryId: string
  location?: string
  comment?: string
}) {
  const actor = await requireAdminActor()
  const { data, error } = await supabaseAdmin.rpc("assign_stock_equipment", {
    p_equipment_id: input.equipmentId,
    p_collaborator_id: input.collaboratorId,
    p_subsidiary_id: input.subsidiaryId,
    p_location: input.location || null,
    p_comment: input.comment || null,
    p_actor_id: actor.id,
  })
  if (error) throw unwrapError(error, "Impossible d'attribuer l'équipement.")
  return data as string
}

export async function updatePhysicalEquipment(input: {
  equipmentId: string
  equipmentNumber?: string
  serialNumber?: string
  imei1?: string
  imei2?: string
  ipAddress?: string
  condition?: string
  status?: StockOperationalStatus
  presenceConfirmed?: boolean
  serialVerified?: boolean
  subsidiaryId?: string
  location?: string
  acquisitionDate?: string
  comment?: string
}) {
  const actor = await requireAdminActor()
  const { data, error } = await supabaseAdmin.rpc("update_stock_equipment", {
    p_equipment_id: input.equipmentId,
    p_equipment_number: input.equipmentNumber || null,
    p_serial_number: input.serialNumber || null,
    p_imei_1: input.imei1 || null,
    p_imei_2: input.imei2 || null,
    p_ip_address: input.ipAddress || null,
    p_asset_condition: input.condition || null,
    p_operational_status: input.status || null,
    p_presence_confirmed: input.presenceConfirmed ?? null,
    p_serial_verified: input.serialVerified ?? null,
    p_subsidiary_id: input.subsidiaryId || null,
    p_location: input.location || null,
    p_acquisition_date: input.acquisitionDate || null,
    p_comment: input.comment || null,
    p_actor_id: actor.id,
  })

  if (error) throw unwrapError(error, "Impossible de modifier l'équipement.")
  return data as string
}

export async function returnPhysicalEquipment(input: {
  assignmentId: string
  condition: string
  nextStatus: "available" | "maintenance" | "out_of_service" | "retired" | "lost"
  location?: string
  comment?: string
}) {
  const actor = await requireAdminActor()
  const { data, error } = await supabaseAdmin.rpc("return_stock_equipment", {
    p_assignment_id: input.assignmentId,
    p_return_condition: input.condition,
    p_new_status: input.nextStatus,
    p_location: input.location || null,
    p_comment: input.comment || null,
    p_actor_id: actor.id,
  })
  if (error) throw unwrapError(error, "Impossible de restituer l'équipement.")
  return data as string
}

export async function reassignPhysicalEquipment(input: {
  assignmentId: string
  collaboratorId: string
  subsidiaryId: string
  location?: string
  comment?: string
}) {
  const actor = await requireAdminActor()
  const { data, error } = await supabaseAdmin.rpc("reassign_stock_equipment", {
    p_assignment_id: input.assignmentId,
    p_new_collaborator_id: input.collaboratorId,
    p_new_subsidiary_id: input.subsidiaryId,
    p_location: input.location || null,
    p_comment: input.comment || null,
    p_actor_id: actor.id,
  })
  if (error) throw unwrapError(error, "Impossible de réaffecter l'équipement.")
  return data as string
}

