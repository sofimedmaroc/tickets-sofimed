import assert from "node:assert/strict"
import test from "node:test"

import {
  getDiagnosticErrorFields,
  sanitizeDiagnosticText,
} from "./stock-assignment-document-diagnostic-format.ts"

test("diagnostic text redacts tokens, personal identifiers, and local paths", () => {
  const result = sanitizeDiagnosticText(
    "Bearer abc.def email user@example.com id 12345678-1234-4234-8234-123456789012 at C:\\Users\\sam\\app",
  )

  assert.doesNotMatch(result, /abc\.def|user@example\.com|12345678-1234|C:\\Users\\sam/i)
  assert.match(result, /\[REDACTED\]/)
  assert.match(result, /\[REDACTED_EMAIL\]/)
  assert.match(result, /\[REDACTED_ID\]/)
  assert.match(result, /\[REDACTED_PATH\]/)
})

test("diagnostic error fields keep safe technical codes and redact sensitive message parts", () => {
  const result = getDiagnosticErrorFields({
    code: "23505",
    message: "duplicate key for user@example.com",
  })

  assert.deepEqual(result, {
    errorCode: "23505",
    errorType: "UnknownError",
    errorMessage: "duplicate key for [REDACTED_EMAIL]",
  })
})
