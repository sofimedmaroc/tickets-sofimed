import { strict as assert } from "node:assert"
import { test } from "node:test"

import { canAssignEquipment, isEquipmentAvailable } from "./stock-rules.ts"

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

