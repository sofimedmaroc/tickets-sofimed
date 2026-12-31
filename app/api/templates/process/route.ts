import { NextRequest, NextResponse } from "next/server"
import { mkdir, readFile, unlink, writeFile } from "fs/promises"
import path from "path"
import { randomUUID } from "crypto"
import PizZip from "pizzip"
import sharp from "sharp"
import {
  documentError,
  requireDocumentAccess,
  requireSameOriginRequest,
} from "@/lib/document-security"
import {
  isSafeTemplateData,
  isSafeTemplateName,
  MAX_DOCUMENT_BODY_BYTES,
  MAX_DOCUMENT_DOWNLOAD_BYTES,
  PRIVATE_DOCUMENT_BUCKET,
} from "@/lib/document-security-rules"
import { processDocxTemplateFromBuffer, replaceDocxPlaceholderImage } from "@/lib/services/docxProcessor"
import { convertDocxBufferToPdf } from "@/lib/services/pdfConverter"
import { supabaseAdmin } from "@/lib/supabase-admin"
import { getSupabaseSubsidiaryAssetPath } from "@/lib/subsidiary-logo"

export const runtime = "nodejs"

type OutputFormat = "docx" | "pdf" | "both"
type ProcessRequest = {
  templateName: string
  data: Record<string, string | number | boolean | null>
  outputFormat?: OutputFormat
  uploadToSupabase?: boolean
}

class PrivateStorageUnavailableError extends Error {}
class DocumentTooLargeError extends Error {}

function isProcessRequest(value: unknown): value is ProcessRequest {
  if (!value || typeof value !== "object" || Array.isArray(value)) return false
  const body = value as Record<string, unknown>

  return (
    isSafeTemplateName(body.templateName) &&
    isSafeTemplateData(body.data) &&
    (body.outputFormat === undefined ||
      body.outputFormat === "docx" ||
      body.outputFormat === "pdf" ||
      body.outputFormat === "both") &&
    (body.uploadToSupabase === undefined ||
      typeof body.uploadToSupabase === "boolean")
  )
}

async function readTemplate(templateName: string): Promise<Buffer | null> {
  const candidates = [
    path.join(process.cwd(), "temp", "templates", templateName),
    path.join(process.cwd(), "public", "templates", templateName),
  ]

  for (const candidate of candidates) {
    try {
      return await readFile(candidate)
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code !== "ENOENT") throw error
    }
  }
  return null
}

async function loadSubsidiaryLogo(name: string): Promise<Buffer | null> {
  const { data: subsidiary, error } = await supabaseAdmin
    .from("subsidiaries")
    .select("image")
    .eq("name", name)
    .maybeSingle()
  if (error) throw error
  const objectPath = getSupabaseSubsidiaryAssetPath(
    subsidiary?.image,
    process.env.NEXT_PUBLIC_SUPABASE_URL,
  )
  if (!objectPath) return null

  const { data, error: downloadError } = await supabaseAdmin.storage
    .from("assets")
    .download(objectPath)
  if (downloadError) throw downloadError
  if (!data) return null
  const source = Buffer.from(await data.arrayBuffer())
  if (source.length === 0 || source.length > 5 * 1024 * 1024) return null
  return sharp(source, { limitInputPixels: 1_000_000 }).rotate().png().toBuffer()
}

export async function POST(request: NextRequest) {
  const authorization = await requireDocumentAccess()
  if (!authorization.ok) return authorization.response
  const originError = requireSameOriginRequest(request)
  if (originError) return originError

  const contentLength = Number(request.headers.get("content-length") || 0)
  if (contentLength > MAX_DOCUMENT_BODY_BYTES) {
    return documentError(413, "Document request is too large")
  }

  let rawBody: string
  let body: unknown
  try {
    rawBody = await request.text()
    if (Buffer.byteLength(rawBody, "utf8") > MAX_DOCUMENT_BODY_BYTES) {
      return documentError(413, "Document request is too large")
    }
    body = JSON.parse(rawBody)
  } catch {
    return documentError(400, "Invalid document request")
  }

  if (!isProcessRequest(body)) {
    return documentError(400, "Invalid document request")
  }

  const outputFormat = body.outputFormat || "both"
  const shouldUpload = body.uploadToSupabase === true
  if (shouldUpload && outputFormat === "docx") {
    return documentError(400, "Private upload requires PDF output")
  }
  const createdFiles: string[] = []
  let completed = false

  try {
    const templateBuffer = await readTemplate(body.templateName)
    if (!templateBuffer) return documentError(404, "Template not found")
    if (templateBuffer.length > MAX_DOCUMENT_DOWNLOAD_BYTES) {
      throw new DocumentTooLargeError()
    }

    const templateZip = new PizZip(templateBuffer)
    if (!templateZip.file("word/document.xml")) {
      return documentError(400, "Invalid DOCX template")
    }

    const outputDirectory = path.join(process.cwd(), "temp", "outputs")
    await mkdir(outputDirectory, { recursive: true, mode: 0o700 })
    const documentId = randomUUID()
    const files: Record<string, { filename: string; size: number }> = {}

    let processedDocxBuffer = await processDocxTemplateFromBuffer(
      templateBuffer,
      body.data,
    )
    const subsidiaryName = body.data.subsidiary_name
    if (typeof subsidiaryName === "string" && subsidiaryName.trim()) {
      const logo = await loadSubsidiaryLogo(subsidiaryName.trim())
      if (logo) {
        processedDocxBuffer = await replaceDocxPlaceholderImage(
          processedDocxBuffer,
          "${subsidiary_logo}",
          logo,
        )
      }
    }
    if (processedDocxBuffer.length > MAX_DOCUMENT_DOWNLOAD_BYTES) {
      throw new DocumentTooLargeError()
    }

    if (outputFormat === "docx" || outputFormat === "both") {
      const filename = `document-${documentId}.docx`
      const filePath = path.join(outputDirectory, filename)
      await writeFile(filePath, processedDocxBuffer, {
        flag: "wx",
        mode: 0o600,
      })
      createdFiles.push(filePath)
      files.docx = { filename, size: processedDocxBuffer.length }
    }

    let pdfBuffer: Buffer | null = null
    let pdfWarning: string | null = null
    if (outputFormat === "pdf" || outputFormat === "both") {
      try {
        pdfBuffer = await convertDocxBufferToPdf(processedDocxBuffer)
        if (pdfBuffer.length > MAX_DOCUMENT_DOWNLOAD_BYTES) {
          throw new DocumentTooLargeError()
        }
      } catch (error) {
        if (error instanceof DocumentTooLargeError) throw error
        console.error("PDF conversion failed")
        if (outputFormat === "pdf") {
          return documentError(500, "Unable to generate PDF")
        }
        pdfWarning = "PDF conversion failed; DOCX is available"
      }
    }

    if (pdfBuffer) {
      const filename = `document-${documentId}.pdf`
      const filePath = path.join(outputDirectory, filename)
      await writeFile(filePath, pdfBuffer, { flag: "wx", mode: 0o600 })
      createdFiles.push(filePath)
      files.pdf = { filename, size: pdfBuffer.length }

      if (shouldUpload) {
        const { data: bucket, error: bucketError } =
          await supabaseAdmin.storage.getBucket(PRIVATE_DOCUMENT_BUCKET)
        if (bucketError || !bucket || bucket.public) {
          console.error("Private document bucket unavailable or public:", bucketError)
          throw new PrivateStorageUnavailableError()
        }

        const filePathInStorage = `reports/${documentId}.pdf`
        const { error: uploadError } = await supabaseAdmin.storage
          .from(PRIVATE_DOCUMENT_BUCKET)
          .upload(filePathInStorage, pdfBuffer, {
            contentType: "application/pdf",
            upsert: false,
          })
        if (uploadError) {
          console.error("Private report upload failed:", uploadError)
          throw new PrivateStorageUnavailableError()
        }

        files.pdf = {
          ...files.pdf,
          filename,
        }
        completed = true
        return NextResponse.json(
          {
            message: "Document processed successfully",
            files,
            supabaseUpload: {
              success: true,
              filePath: filePathInStorage,
              fileName: path.posix.basename(filePathInStorage),
            },
          },
          { headers: { "Cache-Control": "private, no-store" } },
        )
      }
    }

    completed = true
    return NextResponse.json(
      {
        message: "Document processed successfully",
        files,
        ...(pdfWarning ? { warning: pdfWarning } : {}),
      },
      { headers: { "Cache-Control": "private, no-store" } },
    )
  } catch (error) {
    if (error instanceof PrivateStorageUnavailableError) {
      return documentError(503, "Private document storage is unavailable")
    }
    if (error instanceof DocumentTooLargeError) {
      return documentError(413, "Generated document is too large")
    }

    console.error("Document processing failed")
    return documentError(500, "Unable to process document")
  } finally {
    if (!completed) {
      for (const filePath of createdFiles) {
        try {
          await unlink(filePath)
        } catch (error) {
          if ((error as NodeJS.ErrnoException).code !== "ENOENT") {
            console.error("Unable to remove incomplete document output:", error)
          }
        }
      }
    }
  }
}
