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