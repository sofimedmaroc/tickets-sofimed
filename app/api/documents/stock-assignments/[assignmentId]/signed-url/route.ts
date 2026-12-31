import { NextRequest, NextResponse } from "next/server"

import {
  documentError,
  requireDocumentAccess,
} from "@/lib/document-security"
import {
  MAX_DOCUMENT_DOWNLOAD_BYTES,
  PRIVATE_DOCUMENT_BUCKET,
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
  const format = request.nextUrl.searchParams.get("format") || "pdf"
  if (format !== "pdf" && format !== "docx") {
    return documentError(400, "Invalid assignment document request")
  }
  const download = request.nextUrl.searchParams.get("download") === "1"

  try {
    const { data: document, error: documentErrorResult } = await supabaseAdmin
      .from("stock_assignment_documents")
      .select("status, generation_status, generated_file_path, signed_file_path, document_snapshot")
      .eq("assignment_id", assignmentId)
      .maybeSingle()

    if (documentErrorResult) {
      console.error("Unable to read assignment document metadata:", documentErrorResult)
      return documentError(500, "Unable to access document")
    }
    if (!document) return documentError(404, "Document not found")

    const snapshot = document.document_snapshot && typeof document.document_snapshot === "object"
      ? document.document_snapshot as { generatedDocxPath?: unknown }
      : null
    const generatedDocxPath = typeof snapshot?.generatedDocxPath === "string"
      ? snapshot.generatedDocxPath
      : null
    const filePath = variant === "signed"
      ? format === "pdf" && document.status === "signed" ? document.signed_file_path : null
      : document.generation_status !== "ready" ? null
        : format === "docx"
          ? generatedDocxPath || (document.generated_file_path?.endsWith(".docx") ? document.generated_file_path : null)
          : document.generated_file_path?.endsWith(".pdf") || document.generated_file_path?.endsWith(".docx")
            ? document.generated_file_path
            : null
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
      .download(filePath)
    if (error || !data) {
      console.error("Unable to download assignment document:", error)
      return documentError(404, "Document not found")
    }
    if (data.size > MAX_DOCUMENT_DOWNLOAD_BYTES) {
      return documentError(413, "Document is too large")
    }

    const fileName = filePath.slice(filePath.lastIndexOf("/") + 1)
    const contentType = fileName.toLowerCase().endsWith(".pdf")
      ? "application/pdf"
      : "application/vnd.openxmlformats-officedocument.wordprocessingml.document"
    const file = Buffer.from(await data.arrayBuffer())
    const disposition = download ? "attachment" : "inline"

    return new NextResponse(file, {
      headers: {
        "Content-Type": contentType,
        "Content-Disposition": `${disposition}; filename*=UTF-8''${encodeURIComponent(fileName)}`,
        "Content-Length": file.length.toString(),
        "Cache-Control": "private, no-store",
        "X-Content-Type-Options": "nosniff",
      },
    })
  } catch (error) {
    console.error("Assignment document download failed:", error)
    return documentError(500, "Unable to access document")
  }
}
