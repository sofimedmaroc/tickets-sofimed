// stock security rules


import type { StockEquipment } from "@/lib/stock-types"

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
  const attributionMovements = movements.filter(
    (movement) =>
      movement.movement_type === "assignment" ||
      movement.movement_type === "reassignment",
  )

  const movementIds = new Set(
    attributionMovements.map((movement) => movement.id),
  )
  const movementAssignmentIds = new Set(
    attributionMovements
      .map((movement) => movement.assignment_id)
      .filter((assignmentId): assignmentId is string => assignmentId != null),
  )
  const unresolvedAssignmentIds = new Set(
    assignments
      .filter(
        (assignment) =>
          assignment.equipment_id === null &&
          !movementAssignmentIds.has(assignment.id),
      )
      .map((assignment) => assignment.id),
  )

  return movementIds.size + unresolvedAssignmentIds.size
}