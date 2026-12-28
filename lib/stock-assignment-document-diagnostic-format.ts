export function sanitizeDiagnosticText(value: string): string {
  return value
    .replace(/\bBearer\s+[^\s,;]+/gi, "Bearer [REDACTED]")
    .replace(/\b(?:eyJ[A-Za-z0-9_-]{10,}\.){2}[A-Za-z0-9_-]+\b/g, "[REDACTED_TOKEN]")
    .replace(/\b(?:sb_(?:secret|publishable)_[A-Za-z0-9_-]+|(?:sk|pk)_(?:live|test)_[A-Za-z0-9_-]+)\b/gi, "[REDACTED_KEY]")
    .replace(/\b(?:SUPABASE_SERVICE_ROLE_KEY|SUPABASE_ANON_KEY|API_KEY|ACCESS_TOKEN|REFRESH_TOKEN)\s*[:=]\s*["']?[^\s,"']+/gi, "[REDACTED_SECRET]")
    .replace(/\b[\w.+-]+@[\w.-]+\.[A-Za-z]{2,}\b/g, "[REDACTED_EMAIL]")
    .replace(/\b[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}\b/gi, "[REDACTED_ID]")
    .replace(/\b(?:\+?\d[\d .()-]{7,}\d)\b/g, "[REDACTED_NUMBER]")
    .replace(/https?:\/\/[^\s"'<>]+/gi, "[REDACTED_URL]")
    .replace(/(Key\s+\([^)]*\)=\()[^)]*(\))/gi, "$1[REDACTED]$2")
    .replace(/\b[A-Z]:\\Users\\[^\\\s]+/gi, "[REDACTED_PATH]")
    .slice(0, 600)
}

export function getDiagnosticErrorFields(error: unknown) {
  const record =
    typeof error === "object" && error !== null
      ? error as { code?: unknown; name?: unknown; message?: unknown }
      : null
  const rawCode = record?.code
  const rawType =
    error instanceof Error
      ? error.name
      : typeof record?.name === "string"
        ? record.name
        : "UnknownError"
  const rawMessage =
    error instanceof Error
      ? error.message
      : typeof record?.message === "string"
        ? record.message
        : typeof error === "string"
          ? error
          : "Unknown exception"

  return {
    errorCode:
      typeof rawCode === "string" && /^[A-Z0-9]{5}$/.test(rawCode)
        ? rawCode
        : "unknown",
    errorType: sanitizeDiagnosticText(rawType),
    errorMessage: sanitizeDiagnosticText(rawMessage),
  }
}
