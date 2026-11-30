import { strict as assert } from "node:assert"
import { test } from "node:test"
import { canTransitionTicket, getNextWorkTicketStatus, getTicketTrackingStatus, isWorkTicketStatus } from "../shared/ticket-status.ts"

test("le traitement est une étape distincte avant la résolution", () => {
  assert.equal(getNextWorkTicketStatus("open"), "in_progress")
  assert.equal(getNextWorkTicketStatus("in_progress"), "processing")
  assert.equal(getNextWorkTicketStatus("processing"), "resolved")
  assert.equal(getNextWorkTicketStatus("resolved"), null)
  assert.equal(isWorkTicketStatus("processing"), true)
})

test("seul un administrateur peut faire avancer le traitement", () => {
  for (const [from, to] of [["open", "in_progress"], ["in_progress", "processing"], ["processing", "resolved"]]) {
    assert.equal(canTransitionTicket(from, to, "admin", false), true)
    assert.equal(canTransitionTicket(from, to, "user", true), false)
  }
  assert.equal(canTransitionTicket("in_progress", "resolved", "admin", false), false)
})

test("le demandeur conserve la possibilité de fermer son ticket résolu", () => {
  assert.equal(canTransitionTicket("resolved", "closed", "user", true), true)
  assert.equal(canTransitionTicket("resolved", "closed", "user", false), false)
})

test("la validation est affichée uniquement après confirmation d’un ticket résolu ou fermé", () => {
  assert.equal(getTicketTrackingStatus("resolved", false), "resolved")
  assert.equal(getTicketTrackingStatus("resolved", true), "validated")
  assert.equal(getTicketTrackingStatus("closed", true), "validated")
  assert.equal(getTicketTrackingStatus("closed", false), "validated")
  assert.equal(getTicketTrackingStatus("processing", true), "processing")
})
