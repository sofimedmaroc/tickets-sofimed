import "server-only"

import { appendFileSync, mkdirSync } from "node:fs"
import { join } from "node:path"

import {
  getDiagnosticErrorFields,
  sanitizeDiagnosticText,
} from "./stock-assignment-document-diagnostic-format.ts"

const LOG_DIRECTORY = join(process.cwd(), "logs")
const LOG_PATH = join(LOG_DIRECTORY, "stock-assignment-pdf-debug.log")
const UUID_PATTERN = /^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/i

export function recordStockAssignmentPdfDiagnostic({
  diagnosticId,
  event,
  stage,
  error,
}: {
  diagnosticId: string
  event: string
  stage: string
  error?: unknown
}) {
  if (process.env.NODE_ENV !== "development") return

  const record = {
    timestamp: new Date().toISOString(),
    diagnosticId: UUID_PATTERN.test(diagnosticId) ? diagnosticId : "invalid-reference",
    event: sanitizeDiagnosticText(event),
    stage: sanitizeDiagnosticText(stage),
    ...(error === undefined ? {} : getDiagnosticErrorFields(error)),
  }

  try {
    mkdirSync(LOG_DIRECTORY, { recursive: true })
    appendFileSync(LOG_PATH, `${JSON.stringify(record)}\n`, {
      encoding: "utf8",
      mode: 0o600,
    })
  } catch (writeError) {
    const fields = getDiagnosticErrorFields(writeError)
    console.error("[stock-assignment-pdf-debug] file_write_failed", {
      errorCode: fields.errorCode,
      errorType: fields.errorType,
    })
  }
}
