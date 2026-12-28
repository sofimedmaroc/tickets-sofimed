import { NextRequest, NextResponse } from "next/server"
import { supabaseAdmin } from "@/lib/supabase-admin"
import {
  documentError,
  requireDocumentAccess,
  requireSameOriginRequest,
} from "@/lib/document-security"
import {
  isSafePrivateReportPath,
  PRIVATE_DOCUMENT_BUCKET,
  SIGNED_DOCUMENT_URL_TTL_SECONDS,
} from "@/lib/document-security-rules"

export async function POST(request: NextRequest) {
  const authorization = await requireDocumentAccess()
  if (!authorization.ok) return authorization.response
  const originError = requireSameOriginRequest(request)
  if (originError) return originError

  const contentLength = Number(request.headers.get("content-length") || 0)
  if (contentLength > 4096) {
    return documentError(400, "Invalid document request")
  }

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
    !isSafePrivateReportPath((body as { filePath?: unknown }).filePath)
  ) {
    return documentError(400, "Invalid document request")
  }

  try {
    const { data: bucket, error: bucketError } =
      await supabaseAdmin.storage.getBucket(PRIVATE_DOCUMENT_BUCKET)
    if (bucketError || !bucket || bucket.public) {
      console.error("Private document bucket is not configured as private:", bucketError)
      return documentError(503, "Private document storage is unavailable")
    }

    const filePath = (body as { filePath: string }).filePath
    const { data: report, error: reportError } = await supabaseAdmin
      .from("equipment_reports")
      .select("id")
      .eq("pdf_file_path", filePath)
      .maybeSingle()
    if (reportError) {
      console.error("Unable to verify private report record:", reportError)
      return documentError(500, "Unable to access document")
    }
    if (!report) return documentError(404, "Document not found")

    const { data, error } = await supabaseAdmin.storage
      .from(PRIVATE_DOCUMENT_BUCKET)
      .createSignedUrl(filePath, SIGNED_DOCUMENT_URL_TTL_SECONDS, {
        download: true,
      })

    if (error || !data?.signedUrl) {
      console.error("Unable to create a private document link:", error)
      return documentError(404, "Document not found")
    }

    return NextResponse.json(
      {
        signedUrl: data.signedUrl,
        expiresIn: SIGNED_DOCUMENT_URL_TTL_SECONDS,
      },
      { headers: { "Cache-Control": "private, no-store" } },
    )
  } catch (error) {
    console.error("Private document link creation failed:", error)
    return documentError(500, "Unable to access document")
  }
}
