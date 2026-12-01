import assert from "node:assert/strict"
import test from "node:test"
import { canTransitionTicket } from "./ticket-status.ts"

test("only admins can move tickets forward in order", () => {
  assert.equal(canTransitionTicket("open", "pending", "admin", false), true)
  assert.equal(canTransitionTicket("pending", "in_progress", "admin", false), true)
  assert.equal(canTransitionTicket("in_progress", "resolved", "admin", false), true)
  assert.equal(canTransitionTicket("processing", "resolved", "admin", false), true)
  assert.equal(canTransitionTicket("open", "resolved", "admin", false), false)
  assert.equal(canTransitionTicket("open", "pending", "agent", false), false)
})

test("only the ticket creator can close a resolved ticket, regardless of role", () => {
  assert.equal(canTransitionTicket("resolved", "closed", "user", true), true)
  assert.equal(canTransitionTicket("resolved", "closed", "agent", true), true)
  assert.equal(canTransitionTicket("resolved", "closed", "admin", true), true)
  assert.equal(canTransitionTicket("resolved", "closed", "user", false), false)
  assert.equal(canTransitionTicket("closed", "open", "user", true), false)
})
