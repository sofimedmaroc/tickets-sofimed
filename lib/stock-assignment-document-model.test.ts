import assert from "node:assert/strict"
import test from "node:test"

import {
  getAssignmentDocumentRegenerationPolicy,
  isEligibleStockAssignmentDocumentSource,
  isUnsignedReadyAssignmentDocument,
} from "./stock-assignment-document-model.ts"

test("document generation accepts active physical assignments", () => {
  assert.equal(isEligibleStockAssignmentDocumentSource({
    status: "assigned",
    endedAt: null,
    equipmentId: "equipment-id",
  }), true)
})

test("document generation accepts returned physical assignments for manual recovery", () => {
  assert.equal(isEligibleStockAssignmentDocumentSource({
    status: "returned",
    endedAt: "2026-12-28T12:00:00.000Z",
    equipmentId: "equipment-id",
  }), true)
})

test("document generation rejects unlinked and inconsistent assignments", () => {
  assert.equal(isEligibleStockAssignmentDocumentSource({
    status: "assigned",
    endedAt: "2026-12-28T12:00:00.000Z",
    equipmentId: "equipment-id",
  }), false)
  assert.equal(isEligibleStockAssignmentDocumentSource({
    status: "returned",
    endedAt: null,
    equipmentId: "equipment-id",
  }), false)
  assert.equal(isEligibleStockAssignmentDocumentSource({
    status: "returned",
    endedAt: "2026-12-28T12:00:00.000Z",
    equipmentId: null,
  }), false)
})

test("signed documents are preserved and ready documents are reused", () => {
  assert.equal(getAssignmentDocumentRegenerationPolicy({
    status: "signed",
    generationStatus: "failed",
    generatedFilePath: "reports/original.pdf",
  }), "preserve_signed")
  assert.equal(getAssignmentDocumentRegenerationPolicy({
    status: "pending_signature",
    generationStatus: "ready",
    generatedFilePath: "reports/original.pdf",
  }), "reuse_ready")
})

test("failed unsigned documents remain eligible for regeneration", () => {
  assert.equal(getAssignmentDocumentRegenerationPolicy({
    status: "pending_signature",
    generationStatus: "failed",
    generatedFilePath: null,
  }), "generate")
})

test("only ready documents awaiting signature can be regenerated", () => {
  assert.equal(isUnsignedReadyAssignmentDocument({
    status: "pending_signature",
    generationStatus: "ready",
  }), true)
  assert.equal(isUnsignedReadyAssignmentDocument({
    status: "signed",
    generationStatus: "ready",
  }), false)
  assert.equal(isUnsignedReadyAssignmentDocument({
    status: "pending_signature",
    generationStatus: "failed",
  }), false)
})
