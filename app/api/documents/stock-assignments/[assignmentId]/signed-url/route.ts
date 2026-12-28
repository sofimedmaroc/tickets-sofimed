import { NextRequest, NextResponse } from "next/server"

import {
  documentError,
  requireDocumentAccess,
} from "@/lib/document-security"
import {
  PRIVATE_DOCUMENT_BUCKET,
  SIGNED_DOCUMENT_URL_TTL_SECONDS,
  isSafePrivateReportPath,
} from "@/lib/document-security-rules"
import { isStockAssignmentId } from "@/lib/stock-assignment-document-model"
import { supabaseAdmin } from "@/lib/supabase-admin"

export const runtime = "nodejs"

export async function GET(
  request: NextRequest,
  context: { params: Promise<{ assignmentId: string }> },
) {
  const authorization = await requireDocumentAccess()
  if (!authorization.ok) return authorization.response

  const { assignmentId } = await context.params
  if (!isStockAssignmentId(assignmentId)) {
    return documentError(400, "Invalid assignment document request")
  }

  const variant = request.nextUrl.searchParams.get("variant") || "generated"
  if (variant !== "generated" && variant !== "signed") {
    return documentError(400, "Invalid assignment document request")
  }
  const download = request.nextUrl.searchParams.get("download") === "1"

  try {
    const { data: document, error: documentErrorResult } = await supabaseAdmin
      .from("stock_assignment_documents")
      .select("status, generation_status, generated_file_path, signed_file_path")
      .eq("assignment_id", assignmentId)
      .maybeSingle()

    if (documentErrorResult) {
      console.error("Unable to read assignment document metadata:", documentErrorResult)
      return documentError(500, "Unable to access document")
    }
    if (!document) return documentError(404, "Document not found")

    const filePath = variant === "signed"
      ? document.status === "signed" ? document.signed_file_path : null
      : document.generation_status === "ready" ? document.generated_file_path : null
    if (!filePath || !isSafePrivateReportPath(filePath)) {
      return documentError(404, "Document not found")
    }

    const { data: bucket, error: bucketError } =
      await supabaseAdmin.storage.getBucket(PRIVATE_DOCUMENT_BUCKET)
    if (bucketError || !bucket || bucket.public) {
      console.error("Private assignment document bucket is unavailable:", bucketError)
      return documentError(503, "Private document storage is unavailable")
    }

    const { data, error } = await supabaseAdmin.storage
      .from(PRIVATE_DOCUMENT_BUCKET)
      .createSignedUrl(filePath, SIGNED_DOCUMENT_URL_TTL_SECONDS, { download })
    if (error || !data?.signedUrl) {
      console.error("Unable to create assignment document link:", error)
      return documentError(404, "Document not found")
    }

    return NextResponse.redirect(data.signedUrl, {
      status: 302,
      headers: {
        "Cache-Control": "private, no-store",
        "Referrer-Policy": "no-referrer",
      },
    })
  } catch (error) {
    console.error("Assignment document link creation failed:", error)
    return documentError(500, "Unable to access document")
  }
}
