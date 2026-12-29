import type { StockAssignmentDocument } from "@/types/database"

export const STOCK_CONDITIONS = [
  "new",
  "excellent",
  "good",
  "fair",
  "poor",
  "broken",
] as const

export const STOCK_OPERATIONAL_STATUSES = [
  "unconfirmed",
  "available",
  "assigned",
  "maintenance",
  "out_of_service",
  "retired",
  "lost",
] as const

export const STOCK_MOVEMENT_TYPES = [
  "entry",
  "assignment",
  "return",
  "reassignment",
  "transfer",
  "maintenance_start",
  "maintenance_end",
  "status_change",
  "retirement",
  "loss",
  "legacy_snapshot",
] as const

export const MAX_INITIAL_STOCK_QUANTITY = 100

export type StockCondition = (typeof STOCK_CONDITIONS)[number]
export type StockOperationalStatus = (typeof STOCK_OPERATIONAL_STATUSES)[number]
export type StockInventoryStatus = StockOperationalStatus | "archived"
export type StockMovementType = (typeof STOCK_MOVEMENT_TYPES)[number]

export interface InitialStockEquipmentInput {
  equipment_number: string | null
  serial_number: string | null
  imei_1: string | null
  imei_2: string | null
  ip_address: string | null
  asset_condition: StockCondition | null
  presence_confirmed: boolean
  serial_verified: boolean
}

export interface StockCategory {
  id: string
  name: string
  description: string | null
  icon: string | null
  is_active: boolean
}

export interface StockModel {
  id: string
  model_number: string
  name: string
  description: string | null
  characteristics: string | null
  category_id: string
  brand: string
  model: string
  specifications: Record<string, unknown> | null
  purchase_price: number | null
  sell_price: number | null
  is_active: boolean
  created_at: string
  updated_at: string
  category: Pick<StockCategory, "name" | "icon"> | null
}

export interface StockEquipment {
  id: string
  model_id: string
  equipment_number: string | null
  serial_number: string | null
  imei_1: string | null
  imei_2: string | null
  ip_address: string | null
  asset_condition: StockCondition | null
  operational_status: StockOperationalStatus
  presence_confirmed: boolean | null
  serial_verified: boolean
  reconciliation_status: "unresolved" | "candidate" | "confirmed" | "rejected"
  subsidiary_id: string | null
  location: string | null
  acquisition_date: string | null
  deactivated_at: string | null
  legacy_model_id: string | null
  legacy_assignment_id: string | null
  legacy_old_id: number | null
  legacy_data: Record<string, unknown>
  created_at: string
  updated_at: string
}

export interface StockAssignment {
  id: string
  assignment_number: string
  stock_model_id: string | null
  user_id: string
  serial_number: string | null
  imei_1: string | null
  imei_2: string | null
  condition: StockCondition | string
  status: string
  assigned_date: string
  returned_date: string | null
  notes: string | null
  department: string | null
  subsidiary: string | null
  equipment_id: string | null
  assigned_at: string | null
  assigned_by: string | null
  ended_at: string | null
  ended_by: string | null
  end_reason: string | null
  return_condition: string | null
  return_comment: string | null
  legacy_migration_status: string | null
  deleted_at: string | null
  deleted_by: string | null
  created_at: string
  updated_at: string
}

export interface StockMovement {
  id: string
  equipment_id: string
  assignment_id: string | null
  movement_type: StockMovementType
  occurred_at: string
  actor_id: string
  collaborator_id: string | null
  from_subsidiary_id: string | null
  to_subsidiary_id: string | null
  from_location: string | null
  to_location: string | null
  old_status: string | null
  new_status: string | null
  comment: string | null
  metadata: Record<string, unknown>
  created_at: string
}

export interface StockOverview {
  activeModels: number
  activeAssignments: number
  availablePhysicalEquipments: number
  assignedPhysicalEquipments: number
  unavailablePhysicalEquipments: number
  availableHistoricalAssignments: number
  attributionOperations: number
  physicalEquipments: number
  legacyAssignments: number
  linkedAssignments: number
  unresolvedAssignments: number
  identifiableUnresolvedAssignments: number
  pendingReconciliation: number
  categoryDistribution: Array<{
    categoryId: string
    categoryName: string
    equipmentCount: number
    physicalCount: number
    historicalCount: number
    activeCount: number
    availableCount: number
  }>
  statusDistribution: Array<{
    status: StockInventoryStatus
    count: number
    physicalCount: number
    historicalCount: number
  }>
  subsidiaryDistribution: Array<{
    subsidiaryId: string
    name: string
    count: number
    physicalCount: number
    historicalCount: number
  }>
}

export interface StockModelSummary extends StockModel {
  equipmentCount: number
  historicalCount: number
  assignedCount: number
  availableCount: number
  unavailableCount: number
  maintenanceCount: number
  retiredCount: number
  unresolvedLegacyCount: number
}

export interface StockModelAssignmentPreview {
  id: string
  fullName: string | null
  equipmentNumber: string | null
  serialNumber: string | null
  imei1: string | null
  imei2: string | null
  assignedDate: string
  status: string
  isActive: boolean
  requiresReconciliation: boolean
  equipmentId: string | null
}

export interface StockModelEquipmentDependency {
  id: string
  equipmentNumber: string | null
  serialNumber: string | null
  imei1: string | null
  imei2: string | null
  operationalStatus: string
  location: string | null
  references: Array<"current_model" | "legacy_model">
}

export interface StockModelDeletionPreview {
  model: {
    id: string
    name: string
    categoryName: string | null
  }
  assignments: StockModelAssignmentPreview[]
  physicalEquipments: StockModelEquipmentDependency[]
  physicalEquipmentCount: number
  legacyEquipmentReferenceCount: number
}

export interface StockEquipmentDetails extends StockEquipment {
  model: StockModelSummary
  subsidiary: { id: string; name: string } | null
  activeAssignment: (StockAssignment & {
    collaborator: {
      id: string
      full_name: string
      email: string
      department: string
      subsidiary: string
    } | null
  }) | null
}

export interface StockAssignmentDetails extends StockAssignment {
  equipment: StockEquipment | null
  model: StockModel | null
  document: StockAssignmentDocumentSummary | null
  documentSchemaAvailable: boolean
  collaborator: {
    id: string
    full_name: string
    email: string
    department: string
    subsidiary: string
  } | null
}

export type StockAssignmentDocumentSummary = Pick<
  StockAssignmentDocument,
  | "id"
  | "assignment_id"
  | "document_reference"
  | "status"
  | "generation_status"
  | "generated_at"
  | "signed_at"
>

export interface StockMovementDetails extends Omit<StockMovement, "equipment_id" | "actor_id"> {
  equipment_id: string | null
  actor_id: string | null
  source: "movement" | "historical_assignment"
  equipment: StockEquipment | null
  actor: { id: string; full_name: string; email: string } | null
  collaborator: { id: string; full_name: string; email: string } | null
  model: Pick<StockModel, "id" | "name" | "brand" | "model" | "model_number"> | null
}

export interface StockPageData<T> {
  items: T[]
  total: number
}

