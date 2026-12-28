import { NextResponse } from "next/server"
import { readdir, stat } from "fs/promises"
import path from "path"
import { requireDocumentAccess, documentError } from "@/lib/document-security"

export const runtime = "nodejs"

async function listTemplates(directory: string) {
  try {
    const entries = await readdir(directory, { withFileTypes: true })
    const templates = []

    for (const entry of entries) {
      if (!entry.isFile() || !entry.name.toLowerCase().endsWith(".docx")) {
        continue
      }

      const fileStats = await stat(path.join(directory, entry.name))
      templates.push({
        filename: entry.name,
        size: fileStats.size,
        createdAt: fileStats.birthtime,
        modifiedAt: fileStats.mtime,
      })
    }

    return templates
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === "ENOENT") return []
    throw error
  }
}

export async function GET() {
  const authorization = await requireDocumentAccess()
  if (!authorization.ok) return authorization.response

  try {
    const [bundledTemplates, uploadedTemplates] = await Promise.all([
      listTemplates(path.join(process.cwd(), "public", "templates")),
      listTemplates(path.join(process.cwd(), "temp", "templates")),
    ])

    const templates = [...bundledTemplates, ...uploadedTemplates].sort((a, b) =>
      a.filename.localeCompare(b.filename),
    )
    return NextResponse.json(
      { templates },
      { headers: { "Cache-Control": "no-store" } },
    )
  } catch (error) {
    console.error("Document template listing failed:", error)
    return documentError(500, "Unable to list templates")
  }
}
