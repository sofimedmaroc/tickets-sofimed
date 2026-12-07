import assert from "node:assert/strict"
import { test } from "node:test"
import {
  canTransitionTicket,
  getNextWorkTicketStatus,
} from "./ticket-status"

test("work status transitions advance one step at a time", () => {
  assert.equal(getNextWorkTicketStatus("open"), "pending")
  assert.equal(getNextWorkTicketStatus("pending"), "in_progress")
  assert.equal(getNextWorkTicketStatus("in_progress"), "resolved")
  assert.equal(getNextWorkTicketStatus("processing"), "resolved")
})

test("only admins advance work and only the creator validates resolution", () => {
  assert.equal(canTransitionTicket("open", "pending", "admin", false), true)
  assert.equal(canTransitionTicket("open", "in_progress", "admin", false), false)
  assert.equal(canTransitionTicket("pending", "in_progress", "user", false), false)
  assert.equal(canTransitionTicket("in_progress", "resolved", "admin", false), true)
  assert.equal(canTransitionTicket("resolved", "closed", "user", true), true)
  assert.equal(canTransitionTicket("resolved", "closed", "admin", false), false)
})
