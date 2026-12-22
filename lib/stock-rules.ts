import type { StockEquipment } from "@/lib/stock-types"

type AvailabilityInput = Pick<
  StockEquipment,
  "id" | "presence_confirmed" | "operational_status" | "asset_condition" | "deactivated_at"
>

export function isEquipmentAvailable(
  equipment: AvailabilityInput,
  activeAssignmentEquipmentIds: ReadonlySet<string>,
) {
  return equipment.presence_confirmed === true &&
    equipment.operational_status === "available" &&
    equipment.asset_condition !== null &&
    equipment.asset_condition !== "broken" &&
    equipment.deactivated_at === null &&
    !activeAssignmentEquipmentIds.has(equipment.id)
}

export function canAssignEquipment(
  equipment: AvailabilityInput,
  activeAssignmentEquipmentIds: ReadonlySet<string>,
) {
  return isEquipmentAvailable(equipment, activeAssignmentEquipmentIds)
}

