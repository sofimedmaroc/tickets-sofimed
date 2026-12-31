export interface DocumentAccessProfile {
  role: string
  is_active: boolean
  archived_at?: string | null
}

export const PRIVATE_DOCUMENT_BUCKET = "private-documents"
export const SIGNED_DOCUMENT_URL_TTL_SECONDS = 60
export const MAX_DOCUMENT_BODY_BYTES = 1024 * 1024
export const MAX_TEMPLATE_UPLOAD_BYTES = 10 * 1024 * 1024
export const MAX_DOCUMENT_DOWNLOAD_BYTES = 25 * 1024 * 1024

export function isPrivateDocumentBucketAvailable(
  bucket: { public: boolean } | null,
  error: unknown,
): boolean {
  return error === null && bucket !== null && bucket.public === false
}

export function getDocumentAccessStatus(
  userId: string | null,
  profile: DocumentAccessProfile | null,
  adminOnly = false,
): 401 | 403 | null {
  if (!userId) return 401
  if (
    !profile ||
    profile.is_active !== true ||
    profile.archived_at != null
  ) {
    return 403
  }

  const allowedRoles = adminOnly ? ["admin"] : ["admin", "manager"]
  return allowedRoles.includes(profile.role) ? null : 403
}

export function isSafeTemplateName(filename: unknown): filename is string {
  return (
    typeof filename === "string" &&
    filename.length <= 180 &&
    /^[A-Za-z0-9][A-Za-z0-9._-]*\.docx$/i.test(filename) &&
    !filename.includes("..") &&
    !filename.includes("/") &&
    !filename.includes("\\")
  )
}

export function isSafeDocumentFilename(filename: unknown): filename is string {
  return (
    typeof filename === "string" &&
    filename.length <= 180 &&
    /^[\p{L}\p{N}_-][\p{L}\p{N}_.-]*\.(?:pdf|docx)$/iu.test(filename) &&
    !filename.includes("..") &&
    !filename.includes("/") &&
    !filename.includes("\\")
  )
}

export function isSafePrivateReportPath(filePath: unknown): filePath is string {
  return (
    typeof filePath === "string" &&
    /^reports\/[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}\.(?:pdf|docx)$/i.test(
      filePath,
    )
  )
}

export function isSameOriginRequest(
  expectedOrigin: string,
  origin: string | null,
  referer: string | null,
): boolean {
  const requestOrigin = origin || referer
  if (!requestOrigin) return false

  try {
    return new URL(requestOrigin).origin === expectedOrigin
  } catch {
    return false
  }
}

export function escapeHtml(value: string): string {
  return value.replace(/[&<>"']/g, (character) => {
    const entities: Record<string, string> = {
      "&": "&amp;",
      "<": "&lt;",
      ">": "&gt;",
      '"': "&quot;",
      "'": "&#39;",
    }
    return entities[character]
  })
}

export function isSafeTemplateData(value: unknown): value is Record<string, string | number | boolean | null> {
  if (!value || typeof value !== "object" || Array.isArray(value)) return false

  const entries = Object.entries(value)
  return (
    entries.length <= 100 &&
    entries.every(([key, item]) =>
      /^[A-Za-z][A-Za-z0-9_.-]{0,99}$/.test(key) &&
      key !== "__proto__" &&
      key !== "constructor" &&
      key !== "prototype" &&
      (item === null ||
        typeof item === "boolean" ||
        typeof item === "number" ||
        (typeof item === "string" && item.length <= 50_000)),
    )
  )
}
