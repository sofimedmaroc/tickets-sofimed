import assert from "node:assert/strict"
import { test } from "node:test"
import {
  canAdminSetTicketStatus,
  canTransitionTicket,
  getNextWorkTicketStatus,
  getTicketTrackingStatusFlow,
  getTicketTrackingStatus,
  getTicketStatusForStep,
  TICKET_STATUS_LABELS,
  TICKET_TRACKING_STATUS_LABELS,
} from "./ticket-status"

test("work status transitions advance one step at a time", () => {
  assert.equal(getNextWorkTicketStatus("open"), "pending")
  assert.equal(getNextWorkTicketStatus("pending"), "in_progress")
  assert.equal(getNextWorkTicketStatus("in_progress"), "resolved")
  assert.equal(getNextWorkTicketStatus("processing"), "resolved")
})

test("admins cannot skip ahead of the previous tracking step", () => {
  assert.equal(getTicketStatusForStep("validated"), "closed")
  assert.equal(getTicketStatusForStep("pending"), "pending")
  assert.equal(getTicketStatusForStep("bogus"), null)
  assert.equal(canAdminSetTicketStatus("open", "in_progress", "admin"), false)
  assert.equal(canAdminSetTicketStatus("open", "resolved", "admin"), false)
  assert.equal(canAdminSetTicketStatus("open", "pending", "admin"), true)
  assert.equal(canAdminSetTicketStatus("pending", "in_progress", "admin"), true)
  assert.equal(canAdminSetTicketStatus("processing", "resolved", "admin"), true)
  assert.equal(canAdminSetTicketStatus("resolved", "open", "admin"), true)
  assert.equal(canAdminSetTicketStatus("resolved", "closed", "admin"), false)
  assert.equal(canAdminSetTicketStatus("processing", "in_progress", "admin"), false)
  assert.equal(canAdminSetTicketStatus("open", "pending", "user"), false)
})

test("only admins advance work and only the creator validates resolution", () => {
  assert.equal(canTransitionTicket("open", "pending", "admin", false), true)
  assert.equal(canTransitionTicket("open", "in_progress", "admin", false), false)
  assert.equal(canTransitionTicket("pending", "in_progress", "user", false), false)
  assert.equal(canTransitionTicket("in_progress", "resolved", "admin", false), true)
  assert.equal(canTransitionTicket("resolved", "closed", "user", true), true)
  assert.equal(canTransitionTicket("resolved", "closed", "admin", false), false)
})

test("a resolved ticket awaits validation until its creator confirms it", () => {
  assert.equal(TICKET_STATUS_LABELS.resolved, "Traitement terminé")
  assert.equal(TICKET_TRACKING_STATUS_LABELS.awaiting_validation, "En attente de validation")
  assert.equal(getTicketTrackingStatus("resolved", false), "awaiting_validation")
  assert.equal(getTicketTrackingStatus("resolved", true), "validated")
  assert.deepEqual(getTicketTrackingStatusFlow("resolved", false), [
    "open",
    "pending",
    "in_progress",
    "resolved",
    "awaiting_validation",
  ])
  assert.deepEqual(getTicketTrackingStatusFlow("resolved", true), [
    "open",
    "pending",
    "in_progress",
    "resolved",
    "validated",
  ])
  assert.equal(getTicketStatusForStep("awaiting_validation"), null)
  assert.equal(TICKET_STATUS_LABELS.closed, "Validé")
})
