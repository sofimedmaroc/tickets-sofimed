import type { StockEquipment } from "@/lib/stock-types"
import type {
  StockInventoryStatus,
  StockOperationalStatus,
} from "@/lib/stock-types"

type AvailabilityInput = Pick<
  StockEquipment,
  | "id"
  | "presence_confirmed"
  | "operational_status"
  | "asset_condition"
  | "deactivated_at"
>

export function isEquipmentAvailable(
  equipment: AvailabilityInput,
  activeAssignmentEquipmentIds: ReadonlySet<string>,
) {
  return (
    equipment.presence_confirmed === true &&
    equipment.operational_status === "available" &&
    equipment.asset_condition !== null &&
    equipment.asset_condition !== "broken" &&
    equipment.deactivated_at === null &&
    !activeAssignmentEquipmentIds.has(equipment.id)
  )
}

export function canAssignEquipment(
  equipment: AvailabilityInput,
  activeAssignmentEquipmentIds: ReadonlySet<string>,
) {
  return isEquipmentAvailable(equipment, activeAssignmentEquipmentIds)
}

export function getEffectiveEquipmentStatus(
  equipment: AvailabilityInput,
  activeAssignmentEquipmentIds: ReadonlySet<string>,
): StockOperationalStatus {
  if (
    activeAssignmentEquipmentIds.has(equipment.id) ||
    equipment.operational_status === "assigned"
  ) {
    return "assigned"
  }

  if (
    equipment.operational_status === "available" &&
    !isEquipmentAvailable(equipment, activeAssignmentEquipmentIds)
  ) {
    return "unconfirmed"
  }

  return equipment.operational_status
}

export function isLegacyAssignmentActive(assignment: {
  status: string
  ended_at: string | null
}) {
  return assignment.status === "assigned" && assignment.ended_at === null
}

export function matchesAssignmentState(
  assignment: {
    equipment_id: string | null
    status: string
    ended_at: string | null
    condition?: string | null
  },
  state: "active" | "available" | "ended" | "unresolved" | "all",
) {
  if (state === "all") return true
  if (state === "unresolved") return assignment.equipment_id === null
  if (state === "active") return isLegacyAssignmentActive(assignment)
  if (state === "available") {
    return isLegacyEquipmentAvailable({
      ...assignment,
      condition: assignment.condition ?? null,
    })
  }
  return !isLegacyAssignmentActive(assignment)
}

export function getLegacyEquipmentStatus(status: string): StockInventoryStatus {
  switch (status) {
    case "assigned":
      return "assigned"
    case "returned":
      return "available"
    case "maintenance":
      return "maintenance"
    case "out_of_service":
      return "out_of_service"
    case "retired":
      return "retired"
    case "archived":
      return "archived"
    case "lost":
    case "stolen":
      return "lost"
    default:
      return "unconfirmed"
  }
}

export function isLegacyEquipmentAvailable(assignment: {
  status: string
  ended_at: string | null
  condition: string | null
}) {
  return (
    assignment.status === "returned" &&
    assignment.ended_at === null &&
    assignment.condition !== null &&
    assignment.condition !== "broken"
  )
}

export function countAttributionOperations(
  movements: ReadonlyArray<{
    id: string
    movement_type: string
    assignment_id?: string | null
  }>,
  assignments: ReadonlyArray<{
    id: string
    equipment_id: string | null
  }>,
) {
  const attributionMovements = movements.filter(isAttributionOperation)
  const movementIds = new Set(attributionMovements.map((movement) => movement.id))
  const movementAssignmentIds = new Set(
    attributionMovements
      .map((movement) => movement.assignment_id)
      .filter((assignmentId): assignmentId is string => assignmentId !== null && assignmentId !== undefined),
  )
  const historicalAssignmentIds = new Set(
    assignments
      .filter((assignment) =>
        assignment.equipment_id === null &&
        !movementAssignmentIds.has(assignment.id)
      )
      .map((assignment) => assignment.id),
  )

  return movementIds.size + historicalAssignmentIds.size
}

export function isAttributionOperation(movement: {
  movement_type: string
}) {
  return (
    movement.movement_type === "assignment" ||
    movement.movement_type === "reassignment"
  )
}

export function normalizeStockIdentifier(value: string | null | undefined) {
  return value?.trim().toLocaleLowerCase("fr") || null
}

export function normalizeImei(value: string | null | undefined) {
  const normalized = value?.replace(/[\s.-]/g, "") || ""
  return normalized || null
}

export function findStockIdentifierDuplicate(
  existing: ReadonlyArray<{
    id: string
    equipment_number: string | null
    serial_number: string | null
    imei_1: string | null
    imei_2: string | null
  }>,
  candidate: {
    equipmentNumber?: string
    serialNumber?: string
    imei1?: string
    imei2?: string
  },
  excludedEquipmentId?: string,
) {
  const imei1 = normalizeImei(candidate.imei1)
  const imei2 = normalizeImei(candidate.imei2)
  if (imei1 !== null && imei1 === imei2) return "IMEI"

  const identifiers = [
    {
      label: "numéro d’inventaire",
      value: normalizeStockIdentifier(candidate.equipmentNumber),
      values: (item: (typeof existing)[number]) =>
        [normalizeStockIdentifier(item.equipment_number)],
    },
    {
      label: "numéro de série",
      value: normalizeStockIdentifier(candidate.serialNumber),
      values: (item: (typeof existing)[number]) =>
        [normalizeStockIdentifier(item.serial_number)],
    },
    {
      label: "IMEI",
      value: imei1,
      values: (item: (typeof existing)[number]) =>
        [normalizeImei(item.imei_1), normalizeImei(item.imei_2)],
    },
    {
      label: "IMEI",
      value: imei2,
      values: (item: (typeof existing)[number]) =>
        [normalizeImei(item.imei_1), normalizeImei(item.imei_2)],
    },
  ]

  return identifiers.find((identifier) =>
    identifier.value !== null &&
    existing.some((item) =>
      item.id !== excludedEquipmentId &&
      identifier.values(item).includes(identifier.value)
    )
  )?.label ?? null
}

export function countActiveAssignments(
  assignments: ReadonlyArray<{ status: string; ended_at: string | null }>,
) {
  return assignments.filter(isLegacyAssignmentActive).length
}

export function countAvailablePhysicalEquipments(
  equipment: ReadonlyArray<AvailabilityInput>,
  activeAssignmentEquipmentIds: ReadonlySet<string>,
) {
  return equipment.filter((item) =>
    isEquipmentAvailable(item, activeAssignmentEquipmentIds)
  ).length
}

export function countPhysicalEquipmentStatuses(
  equipment: ReadonlyArray<AvailabilityInput>,
  activeAssignmentEquipmentIds: ReadonlySet<string>,
) {
  const assignedCount = equipment.filter((item) =>
    item.operational_status === "assigned" ||
    activeAssignmentEquipmentIds.has(item.id)
  ).length
  const availableCount = countAvailablePhysicalEquipments(
    equipment,
    activeAssignmentEquipmentIds,
  )

  return {
    totalCount: equipment.length,
    assignedCount,
    availableCount,
    unavailableCount: equipment.length - assignedCount - availableCount,
  }
}

export function countAvailableHistoricalAssignments(
  assignments: ReadonlyArray<{
    equipment_id: string | null
    status: string
    ended_at: string | null
    condition: string | null
  }>,
) {
  return assignments.filter((assignment) =>
    assignment.equipment_id === null &&
    isLegacyEquipmentAvailable(assignment)
  ).length
}