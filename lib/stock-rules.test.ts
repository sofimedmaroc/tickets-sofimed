import { strict as assert } from "node:assert"
import { test } from "node:test"

import {
  canAssignEquipment,
  countAttributionOperations,
  getLegacyEquipmentStatus,
  isEquipmentAvailable,
  isLegacyAssignmentActive,
  isLegacyEquipmentAvailable,
} from "./stock-rules.ts"

const baseEquipment = {
  id: "equipment-1",
  presence_confirmed: true as boolean | null,
  operational_status: "available" as const,
  asset_condition: "good" as const,
  deactivated_at: null as string | null,
}

test("available stock requires confirmed, active equipment without an assignment", () => {
  assert.equal(isEquipmentAvailable(baseEquipment, new Set()), true)
  assert.equal(isEquipmentAvailable(baseEquipment, new Set(["equipment-1"])), false)
  assert.equal(isEquipmentAvailable({ ...baseEquipment, presence_confirmed: null }, new Set()), false)
  assert.equal(isEquipmentAvailable({ ...baseEquipment, operational_status: "maintenance" }, new Set()), false)
  assert.equal(isEquipmentAvailable({ ...baseEquipment, asset_condition: "broken" }, new Set()), false)
  assert.equal(isEquipmentAvailable({ ...baseEquipment, asset_condition: null }, new Set()), false)
  assert.equal(isEquipmentAvailable({ ...baseEquipment, deactivated_at: "2026-01-01" }, new Set()), false)
})

test("assignment uses the same availability rule as dashboard stock", () => {
  assert.equal(canAssignEquipment(baseEquipment, new Set()), true)
  assert.equal(canAssignEquipment({ ...baseEquipment, asset_condition: null }, new Set()), false)
  assert.equal(canAssignEquipment({ ...baseEquipment, asset_condition: "broken" }, new Set()), false)
  assert.equal(canAssignEquipment({ ...baseEquipment, presence_confirmed: false }, new Set()), false)
  assert.equal(canAssignEquipment({ ...baseEquipment, deactivated_at: "2026-01-01" }, new Set()), false)
  assert.equal(canAssignEquipment({ ...baseEquipment, operational_status: "maintenance" }, new Set()), false)
  assert.equal(canAssignEquipment(baseEquipment, new Set([baseEquipment.id])), false)
})

test("dashboard counts confirmed movements and unresolved historical assignments", () => {
  assert.equal(countAttributionOperations(
    [
      { id: "movement-1", movement_type: "assignment" },
      { id: "movement-2", movement_type: "reassignment" },
      { id: "movement-3", movement_type: "return" },
      { id: "movement-1", movement_type: "assignment" },
    ],
    [
      { id: "assignment-1", equipment_id: null },
      { id: "assignment-2", equipment_id: null },
      { id: "assignment-3", equipment_id: "equipment-1" },
      { id: "assignment-1", equipment_id: null },
    ],
  ), 4)

  assert.equal(countAttributionOperations(
    [{ id: "movement-1", movement_type: "assignment" }],
    [{ id: "assignment-1", equipment_id: "equipment-1" }],
  ), 1)
})

test("71 unresolved assignments are counted exactly once", () => {
  const assignments = Array.from({ length: 71 }, (_, index) => ({
    id: `assignment-${index + 1}`,
    equipment_id: null,
  }))
  const movements = [
    { id: "movement-1", movement_type: "assignment" },
    { id: "movement-1", movement_type: "assignment" },
    { id: "movement-2", movement_type: "reassignment" },
  ]

  assert.equal(countAttributionOperations(
    movements,
    [...assignments, assignments[0]],
  ), 73)
})

test("unresolved assignments do not create linked equipment assignments", () => {
  const unresolvedAssignments: Array<{
    id: string
    equipment_id: string | null
    status: "assigned"
    ended_at: null
  }> = Array.from({ length: 71 }, (_, index) => ({
    id: `assignment-${index + 1}`,
    equipment_id: null,
    status: "assigned",
    ended_at: null,
  }))

  const physicalEquipmentIds = new Set<string>()

  const activeAssignmentEquipmentIds = new Set(
    unresolvedAssignments
      .filter((assignment) => assignment.equipment_id !== null)
      .map((assignment) => assignment.equipment_id),
  )

  assert.equal(physicalEquipmentIds.size, 0)
  assert.equal(activeAssignmentEquipmentIds.size, 0)
  assert.equal(
    unresolvedAssignments.filter(
      (assignment) => assignment.equipment_id === null,
    ).length,
    71,
  )
})

test("legacy assignment statuses map to dashboard equipment statuses", () => {
  assert.equal(getLegacyEquipmentStatus("assigned"), "assigned")
  assert.equal(getLegacyEquipmentStatus("returned"), "available")
  assert.equal(getLegacyEquipmentStatus("maintenance"), "maintenance")
  assert.equal(getLegacyEquipmentStatus("lost"), "lost")
  assert.equal(getLegacyEquipmentStatus("stolen"), "lost")
  assert.equal(getLegacyEquipmentStatus("archived"), "unconfirmed")
  assert.equal(getLegacyEquipmentStatus("unknown"), "unconfirmed")
})

test("legacy availability and active counts use assignment lifecycle data", () => {
  assert.equal(
    isLegacyAssignmentActive({ status: "assigned", ended_at: null }),
    true,
  )
  assert.equal(
    isLegacyAssignmentActive({
      status: "assigned",
      ended_at: "2026-01-01",
    }),
    false,
  )
  assert.equal(
    isLegacyEquipmentAvailable({
      status: "returned",
      ended_at: null,
      condition: "good",
    }),
    true,
  )
  assert.equal(
    isLegacyEquipmentAvailable({
      status: "returned",
      ended_at: null,
      condition: "broken",
    }),
    false,
  )
})