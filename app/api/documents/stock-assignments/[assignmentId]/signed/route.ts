import { randomUUID } from "node:crypto"
import { NextRequest, NextResponse } from "next/server"

import {
  documentError,
  requireDocumentAccess,
  requireSameOriginRequest,
} from "@/lib/document-security"
import {
  MAX_DOCUMENT_DOWNLOAD_BYTES,
  PRIVATE_DOCUMENT_BUCKET,
  isSafePrivateReportPath,
} from "@/lib/document-security-rules"
import { isStockAssignmentId } from "@/lib/stock-assignment-document-model"
import { supabaseAdmin } from "@/lib/supabase-admin"

export const runtime = "nodejs"

const MAX_MULTIPART_OVERHEAD_BYTES = 64 * 1024

export async function POST(
  request: NextRequest,
  context: { params: Promise<{ assignmentId: string }> },
) {
  const authorization = await requireDocumentAccess()
  if (!authorization.ok) return authorization.response
  const originError = requireSameOriginRequest(request)
  if (originError) return originError

  const { assignmentId } = await context.params
  if (!isStockAssignmentId(assignmentId)) {
    return documentError(400, "Invalid assignment document request")
  }

  const contentLength = request.headers.get("content-length")
  if (
    contentLength &&
    (!/^\d+$/.test(contentLength) ||
      Number(contentLength) > MAX_DOCUMENT_DOWNLOAD_BYTES + MAX_MULTIPART_OVERHEAD_BYTES)
  ) {
    return documentError(413, "PDF exceeds the allowed size")
  }

  let formData: FormData
  try {
    formData = await request.formData()
  } catch {
    return documentError(400, "A PDF file is required")
  }

  const file = formData.get("file")
  if (
    !(file instanceof File) ||
    file.type.toLowerCase() !== "application/pdf" ||
    file.size === 0 ||
    file.size > MAX_DOCUMENT_DOWNLOAD_BYTES
  ) {
    return documentError(400, "A valid PDF file is required")
  }

  try {
    const bytes = Buffer.from(await file.arrayBuffer())
    if (bytes.length < 5 || bytes.subarray(0, 5).toString("ascii") !== "%PDF-") {
      return documentError(400, "A valid PDF file is required")
    }

    const { data: document, error: documentErrorResult } = await supabaseAdmin
      .from("stock_assignment_documents")
      .select("id, status, generation_status")
      .eq("assignment_id", assignmentId)
      .maybeSingle()
    if (documentErrorResult) {
      console.error("Unable to read assignment document metadata:", documentErrorResult)
      return documentError(500, "Unable to store signed document")
    }
    if (!document) return documentError(404, "Document not found")
    if (document.generation_status !== "ready") {
      return documentError(409, "The original assignment document is not ready")
    }
    if (document.status === "signed") {
      return documentError(409, "A signed document is already recorded")
    }

    const { data: bucket, error: bucketError } =
      await supabaseAdmin.storage.getBucket(PRIVATE_DOCUMENT_BUCKET)
    if (bucketError || !bucket || bucket.public) {
      console.error("Private assignment document bucket is unavailable:", bucketError)
      return documentError(503, "Private document storage is unavailable")
    }

    const filePath = `reports/${randomUUID()}.pdf`
    if (!isSafePrivateReportPath(filePath)) {
      return documentError(500, "Unable to store signed document")
    }

    const { error: uploadError } = await supabaseAdmin.storage
      .from(PRIVATE_DOCUMENT_BUCKET)
      .upload(filePath, bytes, {
        contentType: "application/pdf",
        upsert: false,
      })
    if (uploadError) {
      console.error("Unable to upload signed assignment document:", uploadError)
      return documentError(500, "Unable to store signed document")
    }

    const signedAt = new Date().toISOString()
    const { data: updated, error: updateError } = await supabaseAdmin
      .from("stock_assignment_documents")
      .update({
        status: "signed",
        signed_file_path: filePath,
        signed_at: signedAt,
        signed_by: authorization.actor.userId,
        updated_at: signedAt,
      })
      .eq("id", document.id)
      .eq("status", "pending_signature")
      .eq("generation_status", "ready")
      .select("id")
      .maybeSingle()

    if (updateError || !updated) {
      const { error: cleanupError } = await supabaseAdmin.storage
        .from(PRIVATE_DOCUMENT_BUCKET)
        .remove([filePath])
      if (cleanupError) {
        console.error("Unable to clean up unlinked signed PDF:", cleanupError)
      }
      if (updateError) {
        console.error("Unable to record signed assignment document:", updateError)
        return documentError(500, "Unable to store signed document")
      }
      return documentError(409, "The assignment document has already changed")
    }

    return NextResponse.json(
      { status: "signed" },
      { headers: { "Cache-Control": "private, no-store" } },
    )
  } catch (error) {
    console.error("Signed assignment document upload failed:", error)
    return documentError(500, "Unable to store signed document")
  }
}
