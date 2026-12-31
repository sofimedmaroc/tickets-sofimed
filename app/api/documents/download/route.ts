import { NextRequest, NextResponse } from "next/server"
import { supabaseAdmin } from "@/lib/supabase-admin"
import {
  documentError,
  requireDocumentAccess,
  requireSameOriginRequest,
} from "@/lib/document-security"
import {
  isSafeDocumentFilename,
  isSafePrivateReportPath,
  MAX_DOCUMENT_DOWNLOAD_BYTES,
  PRIVATE_DOCUMENT_BUCKET,
} from "@/lib/document-security-rules"

export async function POST(request: NextRequest) {
  const authorization = await requireDocumentAccess()
  if (!authorization.ok) return authorization.response
  const originError = requireSameOriginRequest(request)
  if (originError) return originError

  const contentLength = Number(request.headers.get("content-length") || 0)
  if (contentLength > 4096) return documentError(400, "Invalid document request")

  let body: unknown
  try {
    const rawBody = await request.text()
    if (Buffer.byteLength(rawBody, "utf8") > 4096) {
      return documentError(400, "Invalid document request")
    }
    body = JSON.parse(rawBody)
  } catch {
    return documentError(400, "Invalid document request")
  }

  if (
    !body ||
    typeof body !== "object" ||
    Array.isArray(body) ||
    !isSafePrivateReportPath((body as { filePath?: unknown }).filePath) ||
    !(body as { filePath: string }).filePath.endsWith(".pdf")
  ) {
    return documentError(400, "Invalid document request")
  }

  const filePath = (body as { filePath: string }).filePath
  try {
    const { data: bucket, error: bucketError } =
      await supabaseAdmin.storage.getBucket(PRIVATE_DOCUMENT_BUCKET)
    if (bucketError || !bucket || bucket.public) {
      console.error("Private document bucket is not configured as private:", bucketError)
      return documentError(503, "Private document storage is unavailable")
    }

    const { data: report, error: reportError } = await supabaseAdmin
      .from("equipment_reports")
      .select("pdf_file_name")
      .eq("pdf_file_path", filePath)
      .maybeSingle()
    if (reportError) {
      console.error("Unable to verify private report record:", reportError)
      return documentError(500, "Unable to access document")
    }
    if (!report) return documentError(404, "Document not found")

    const { data, error } = await supabaseAdmin.storage
      .from(PRIVATE_DOCUMENT_BUCKET)
      .download(filePath)
    if (error || !data) {
      console.error("Unable to download private report:", error)
      return documentError(404, "Document not found")
    }
    if (data.size > MAX_DOCUMENT_DOWNLOAD_BYTES) {
      return documentError(413, "Document is too large")
    }

    const fallbackName = filePath.slice(filePath.lastIndexOf("/") + 1)
    const fileName = isSafeDocumentFilename(report.pdf_file_name)
      ? report.pdf_file_name
      : fallbackName
    const file = Buffer.from(await data.arrayBuffer())

    return new NextResponse(file, {
      headers: {
        "Content-Type": "application/pdf",
        "Content-Disposition": `attachment; filename*=UTF-8''${encodeURIComponent(fileName)}`,
        "Content-Length": file.length.toString(),
        "Cache-Control": "private, no-store",
        "X-Content-Type-Options": "nosniff",
      },
    })
  } catch (error) {
    console.error("Private report download failed:", error)
    return documentError(500, "Unable to access document")
  }
}
