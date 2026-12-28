import { NextRequest, NextResponse } from "next/server"
import { mkdir, writeFile } from "fs/promises"
import path from "path"
import { v4 as uuidv4 } from "uuid"
import PizZip from "pizzip"
import {
  requireDocumentAccess,
  documentError,
  requireSameOriginRequest,
} from "@/lib/document-security"
import { MAX_TEMPLATE_UPLOAD_BYTES } from "@/lib/document-security-rules"

export const runtime = "nodejs"

export async function POST(request: NextRequest) {
  const authorization = await requireDocumentAccess()
  if (!authorization.ok) return authorization.response
  const originError = requireSameOriginRequest(request)
  if (originError) return originError

  const contentLength = Number(request.headers.get("content-length") || 0)
  if (contentLength > MAX_TEMPLATE_UPLOAD_BYTES + 1024 * 1024) {
    return documentError(413, "Template file is too large")
  }

  try {
    const formData = await request.formData()
    const file = formData.get("template")

    if (!(file instanceof File) || file.size === 0) {
      return documentError(400, "A template file is required")
    }

    if (
      file.size > MAX_TEMPLATE_UPLOAD_BYTES ||
      !file.name.toLowerCase().endsWith(".docx")
    ) {
      return documentError(400, "Only DOCX files up to 10 MB are allowed")
    }

    const bytes = Buffer.from(await file.arrayBuffer())
    let zip: PizZip
    try {
      zip = new PizZip(bytes)
    } catch {
      return documentError(400, "The uploaded file is not a valid DOCX document")
    }

    if (!zip.file("word/document.xml")) {
      return documentError(400, "The uploaded file is not a valid DOCX document")
    }

    const templatesDir = path.join(process.cwd(), "temp", "templates")
    await mkdir(templatesDir, { recursive: true, mode: 0o700 })
    const filename = `template-${uuidv4()}.docx`
    await writeFile(path.join(templatesDir, filename), bytes, {
      flag: "wx",
      mode: 0o600,
    })

    return NextResponse.json(
      { message: "Template uploaded successfully", filename },
      { headers: { "Cache-Control": "no-store" } },
    )
  } catch (error) {
    console.error("Document template upload failed:", error)
    return documentError(500, "Unable to upload template")
  }
}
