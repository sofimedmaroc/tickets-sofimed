import assert from "node:assert/strict"
import {
  escapeHtml,
  getDocumentAccessStatus,
  isSafeDocumentFilename,
  isSafePrivateReportPath,
  isSafeTemplateData,
  isSafeTemplateName,
  isSameOriginRequest,
  isPrivateDocumentBucketAvailable,
  MAX_DOCUMENT_BODY_BYTES,
  MAX_DOCUMENT_DOWNLOAD_BYTES,
  MAX_TEMPLATE_UPLOAD_BYTES,
  PRIVATE_DOCUMENT_BUCKET,
  SIGNED_DOCUMENT_URL_TTL_SECONDS,
} from "../lib/document-security-rules.ts"

assert.equal(getDocumentAccessStatus(null, null), 401)
assert.equal(getDocumentAccessStatus("user-1", null), 403)
assert.equal(
  getDocumentAccessStatus("user-1", {
    role: "user",
    is_active: true,
    archived_at: null,
  }),
  403,
)
assert.equal(
  getDocumentAccessStatus("user-1", {
    role: "manager",
    is_active: false,
    archived_at: null,
  }),
  403,
)
assert.equal(
  getDocumentAccessStatus("user-1", {
    role: "admin",
    is_active: true,
    archived_at: "2026-12-01T00:00:00Z",
  }),
  403,
)
assert.equal(
  getDocumentAccessStatus("user-1", {
    role: "manager",
    is_active: true,
    archived_at: null,
  }),
  null,
)
assert.equal(
  getDocumentAccessStatus(
    "user-1",
    { role: "manager", is_active: true },
    true,
  ),
  403,
)
assert.equal(
  getDocumentAccessStatus(
    "user-1",
    { role: "admin", is_active: true },
    true,
  ),
  null,
)

assert.equal(isSafeTemplateName("template_sofimed.docx"), true)
for (const name of ["../secret.docx", "a..b.docx", "x/y.docx", "x\\y.docx", "file.pdf"]) {
  assert.equal(isSafeTemplateName(name), false, `unsafe template name: ${name}`)
}

assert.equal(isSafeDocumentFilename("document-123.pdf"), true)
assert.equal(isSafeDocumentFilename("Rapport_Utilisateur_Laptop.pdf"), true)
for (const name of ["../secret.pdf", "%2e%2e%2fsecret.pdf", "foo..pdf", "folder/file.pdf", "report.exe"]) {
  assert.equal(isSafeDocumentFilename(name), false, `unsafe document name: ${name}`)
}

assert.equal(
  isSafePrivateReportPath("reports/123e4567-e89b-42d3-a456-426614174000.pdf"),
  true,
)
assert.equal(isSafePrivateReportPath("reports/../../secret.pdf"), false)
assert.equal(isSafePrivateReportPath("assets/reports/report.pdf"), false)

assert.equal(
  isSameOriginRequest("https://app.example.test", "https://app.example.test", null),
  true,
)
assert.equal(
  isSameOriginRequest("https://app.example.test", null, "https://app.example.test/reports"),
  true,
)
assert.equal(
  isSameOriginRequest("https://app.example.test", "https://evil.example.test", null),
  false,
)
assert.equal(isSameOriginRequest("https://app.example.test", null, null), false)

assert.equal(
  escapeHtml(`<script>alert("x") & 'y'</script>`),
  "&lt;script&gt;alert(&quot;x&quot;) &amp; &#39;y&#39;&lt;/script&gt;",
)
assert.equal(isSafeTemplateData({ userName: "Example", count: 2 }), true)
assert.equal(isSafeTemplateData([]), false)
assert.equal(isSafeTemplateData(JSON.parse('{"__proto__":{"polluted":true}}')), false)
assert.equal(isSafeTemplateData({ value: "x".repeat(50_001) }), false)

assert.equal(PRIVATE_DOCUMENT_BUCKET, "private-documents")
assert.equal(isPrivateDocumentBucketAvailable({ public: false }, null), true)
assert.equal(isPrivateDocumentBucketAvailable(null, { message: "Bucket not found" }), false)
assert.equal(isPrivateDocumentBucketAvailable({ public: true }, null), false)
assert.equal(isPrivateDocumentBucketAvailable({ public: false }, { message: "request failed" }), false)
assert.equal(SIGNED_DOCUMENT_URL_TTL_SECONDS, 60)
assert.equal(MAX_TEMPLATE_UPLOAD_BYTES, 10 * 1024 * 1024)
assert.equal(MAX_DOCUMENT_BODY_BYTES, 1024 * 1024)
assert.equal(MAX_DOCUMENT_DOWNLOAD_BYTES, 25 * 1024 * 1024)

console.log("Document security rules: all assertions passed")
