import { NextRequest, NextResponse } from "next/server"
import { readFile, realpath, stat } from "fs/promises"
import path from "path"
import {
  requireDocumentAccess,
  documentError,
} from "@/lib/document-security"
import {
  isSafeDocumentFilename,
  MAX_DOCUMENT_DOWNLOAD_BYTES,
} from "@/lib/document-security-rules"

export const runtime = "nodejs"

export async function GET(
  _request: NextRequest,
  props: { params: Promise<{ filename: string }> },
) {
  const authorization = await requireDocumentAccess()
  if (!authorization.ok) return authorization.response

  try {
    const { filename } = await props.params
    if (!isSafeDocumentFilename(filename)) {
      return documentError(400, "Invalid document name")
    }

    const outputsDir = path.join(process.cwd(), "temp", "outputs")
    const outputRoot = await realpath(outputsDir).catch((error: NodeJS.ErrnoException) => {
      if (error.code === "ENOENT") return null
      throw error
    })
    if (!outputRoot) return documentError(404, "Document not found")

    const candidatePath = path.join(outputRoot, filename)
    const resolvedPath = await realpath(candidatePath).catch((error: NodeJS.ErrnoException) => {
      if (error.code === "ENOENT") return null
      throw error
    })
    if (
      !resolvedPath ||
      !resolvedPath.startsWith(`${outputRoot}${path.sep}`)
    ) {
      return documentError(404, "Document not found")
    }

    const fileStats = await stat(resolvedPath)
    if (!fileStats.isFile()) return documentError(404, "Document not found")
    if (fileStats.size > MAX_DOCUMENT_DOWNLOAD_BYTES) {
      return documentError(413, "Document is too large")
    }

    const fileBuffer = await readFile(resolvedPath)
    const contentType = filename.toLowerCase().endsWith(".pdf")
      ? "application/pdf"
      : "application/vnd.openxmlformats-officedocument.wordprocessingml.document"

    return new NextResponse(fileBuffer, {
      headers: {
        "Content-Type": contentType,
        "Content-Disposition": `attachment; filename*=UTF-8''${encodeURIComponent(filename)}`,
        "Content-Length": fileBuffer.length.toString(),
        "Cache-Control": "private, no-store",
        "X-Content-Type-Options": "nosniff",
      },
    })
  } catch (error) {
    console.error("Document download failed:", error)
    return documentError(500, "Unable to download document")
  }
}
