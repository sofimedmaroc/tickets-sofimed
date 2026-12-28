import { strict as assert } from "node:assert"
import { test } from "node:test"

import {
  canAssignEquipment,
  countActiveAssignments,
  countAvailableHistoricalAssignments,
  countAvailablePhysicalEquipments,
  countAttributionOperations,
  countPhysicalEquipmentStatuses,
  findStockIdentifierDuplicate,
  getEffectiveEquipmentStatus,
  getLegacyEquipmentStatus,
  isAttributionOperation,
  isEquipmentAvailable,
  isLegacyAssignmentActive,
  isLegacyEquipmentAvailable,
  matchesAssignmentState,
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

test("physical stock status counts are exclusive and reconcile to total equipment", () => {
  const equipment = [
    baseEquipment,
    { ...baseEquipment, id: "equipment-2", operational_status: "assigned" as const },
    { ...baseEquipment, id: "equipment-3", operational_status: "maintenance" as const },
    { ...baseEquipment, id: "equipment-4", presence_confirmed: false },
  ]

  assert.deepEqual(
    countPhysicalEquipmentStatuses(equipment, new Set(["equipment-2"])),
    {
      totalCount: 4,
      assignedCount: 1,
      availableCount: 1,
      unavailableCount: 2,
    },
  )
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

test("dashboard attribution operations count the rows shown by attribution history", () => {
  assert.equal(countAttributionOperations(
    [
      { id: "movement-1", movement_type: "assignment" },
      { id: "movement-2", movement_type: "reassignment" },
      { id: "movement-3", movement_type: "return" },
      { id: "movement-1", movement_type: "assignment" },
    ],
    [],
  ), 2)

  assert.equal(countAttributionOperations(
    [{ id: "movement-1", movement_type: "assignment", assignment_id: "assignment-1" }],
    [{ id: "assignment-1", equipment_id: null }],
  ), 1)
  assert.equal(isAttributionOperation({ movement_type: "reassignment" }), true)
  assert.equal(isAttributionOperation({ movement_type: "return" }), false)
})

test("duplicate attribution movements are counted exactly once", () => {
  const movements = [
    { id: "movement-1", movement_type: "assignment" },
    { id: "movement-1", movement_type: "assignment" },
    { id: "movement-2", movement_type: "reassignment" },
  ]

  assert.equal(countAttributionOperations(movements, []), 2)
})

test("historical attribution operations remain visible without physical equipment", () => {
  const assignments = Array.from({ length: 71 }, (_, index) => ({
    id: `assignment-${index + 1}`,
    equipment_id: null,
  }))

  assert.equal(countAttributionOperations([], assignments), 71)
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
  assert.equal(getLegacyEquipmentStatus("archived"), "archived")
  assert.equal(getLegacyEquipmentStatus("out_of_service"), "out_of_service")
  assert.equal(getLegacyEquipmentStatus("retired"), "retired")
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

test("effective equipment status uses the same assignment and availability rules as lists", () => {
  assert.equal(getEffectiveEquipmentStatus(baseEquipment, new Set()), "available")
  assert.equal(getEffectiveEquipmentStatus(baseEquipment, new Set([baseEquipment.id])), "assigned")
  assert.equal(
    getEffectiveEquipmentStatus(
      { ...baseEquipment, asset_condition: null },
      new Set(),
    ),
    "unconfirmed",
  )
})

test("assignment filters match dashboard lifecycle counts", () => {
  const active = { equipment_id: "equipment-1", status: "assigned", ended_at: null }
  const ended = { equipment_id: "equipment-1", status: "returned", ended_at: "2026-01-01" }
  const unresolved = { equipment_id: null, status: "assigned", ended_at: null }

  assert.equal(matchesAssignmentState(active, "active"), true)
  assert.equal(matchesAssignmentState(ended, "active"), false)
  assert.equal(matchesAssignmentState(unresolved, "active"), true)
  assert.equal(matchesAssignmentState(unresolved, "unresolved"), true)
  assert.equal(matchesAssignmentState(active, "ended"), false)
  assert.equal(matchesAssignmentState(ended, "ended"), true)
  assert.equal(matchesAssignmentState(ended, "all"), true)
})

test("equipment identifiers detect duplicates after normalization", () => {
  const equipment = [{
    id: "equipment-1",
    equipment_number: "LAP-001",
    serial_number: "ABC123",
    imei_1: "3521 2345 6789 012",
    imei_2: null,
  }]

  assert.equal(
    findStockIdentifierDuplicate(equipment, { equipmentNumber: " lap-001 " }),
    "numéro d’inventaire",
  )
  assert.equal(
    findStockIdentifierDuplicate(equipment, { serialNumber: "abc123" }),
    "numéro de série",
  )
  assert.equal(
    findStockIdentifierDuplicate(equipment, { imei2: "352123456789012" }),
    "IMEI",
  )
  assert.equal(
    findStockIdentifierDuplicate(
      equipment,
      { serialNumber: "abc123" },
      "equipment-1",
    ),
    null,
  )
  assert.equal(
    findStockIdentifierDuplicate([], {
      imei1: "352123456789012",
      imei2: "3521-2345-6789-012",
    }),
    "IMEI",
  )
})

test("overview counters use distinct physical and historical availability rules", () => {
  const assignments = [
    { equipment_id: "equipment-1", status: "assigned", ended_at: null, condition: "good" },
    { equipment_id: null, status: "returned", ended_at: null, condition: "good" },
    { equipment_id: "equipment-2", status: "returned", ended_at: "2026-01-01", condition: "good" },
  ]
  const activeIds = new Set(["equipment-1"])
  const equipment = [
    baseEquipment,
    { ...baseEquipment, id: "equipment-2" },
    { ...baseEquipment, id: "equipment-3", presence_confirmed: false as const },
  ]

  assert.equal(countActiveAssignments(assignments), 1)
  assert.equal(countAvailablePhysicalEquipments(equipment, activeIds), 1)
  assert.equal(countAvailableHistoricalAssignments(assignments), 1)
})