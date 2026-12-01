import { strict as assert } from "node:assert"
import { test } from "node:test"
import { canTransitionTicket, getNextWorkTicketStatus, getTicketTrackingStatus, isWorkTicketStatus, normalizeTicketStatus } from "../shared/ticket-status.ts"

test("le parcours suit les statuts canoniques et conserve la compatibilité historique", () => {
  assert.equal(getNextWorkTicketStatus("open"), "pending")
  assert.equal(getNextWorkTicketStatus("pending"), "processing")
  assert.equal(getNextWorkTicketStatus("processing"), "resolved")
  assert.equal(getNextWorkTicketStatus("resolved"), null)
  assert.equal(isWorkTicketStatus("processing"), true)
  assert.equal(normalizeTicketStatus("in_progress"), "pending")
})

test("les administrateurs modifient les statuts, la validation reste réservée au demandeur", () => {
  assert.equal(canTransitionTicket("open", "resolved", "admin", false), true)
  assert.equal(canTransitionTicket("resolved", "cancelled", "admin", false), true)
  assert.equal(canTransitionTicket("resolved", "closed", "admin", false), false)
  assert.equal(canTransitionTicket("resolved", "closed", "user", true), true)
  assert.equal(canTransitionTicket("resolved", "closed", "user", false), false)
})

test("l’affichage traduit les anciens statuts et reflète la validation", () => {
  assert.equal(getTicketTrackingStatus("in_progress", false), "pending")
  assert.equal(getTicketTrackingStatus("resolved", false), "resolved")
  assert.equal(getTicketTrackingStatus("resolved", true), "closed")
  assert.equal(getTicketTrackingStatus("closed", false), "closed")
  assert.equal(getTicketTrackingStatus("cancelled", false), "cancelled")
})
