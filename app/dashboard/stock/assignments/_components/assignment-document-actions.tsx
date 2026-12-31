"use client"

import { useEffect, useRef, useState } from "react"
import {
  ChevronDown,
  Download,
  FileText,
  Loader2,
  Printer,
  RefreshCw,
  Upload,
} from "lucide-react"
import { useRouter } from "next/navigation"
import { toast } from "sonner"

import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import { MAX_DOCUMENT_DOWNLOAD_BYTES } from "@/lib/document-security-rules"
import type { StockAssignmentDocumentSummary } from "@/lib/stock-types"
import {
  regenerateAssignmentDocumentAction,
  retryAssignmentDocumentAction,
} from "../../stock-actions"

function documentStatus(document: StockAssignmentDocumentSummary | null, schemaAvailable: boolean) {
  if (!schemaAvailable) return { label: "Migration requise", className: "border-amber-200 bg-amber-50 text-amber-800" }
  if (!document) return { label: "Non généré", className: "border-slate-200 bg-slate-50 text-slate-600" }
  if (document.generation_status === "generating") return { label: "Génération en cours", className: "border-blue-200 bg-blue-50 text-blue-700" }
  if (document.generation_status === "failed") return { label: "Échec de génération", className: "border-red-200 bg-red-50 text-red-700" }
  if (document.generation_status !== "ready") return { label: "En attente", className: "border-amber-200 bg-amber-50 text-amber-800" }
  if (document.status === "signed") return { label: "Signé", className: "border-emerald-200 bg-emerald-50 text-emerald-700" }
  return { label: "En attente de signature", className: "border-amber-200 bg-amber-50 text-amber-800" }
}

export function AssignmentDocumentActions({
  assignmentId,
  document,
  schemaAvailable,
  canManageDocuments,
}: {
  assignmentId: string
  document: StockAssignmentDocumentSummary | null
  schemaAvailable: boolean
  canManageDocuments: boolean
}) {
  const router = useRouter()
  const fileInput = useRef<HTMLInputElement>(null)
  const [uploading, setUploading] = useState(false)
  const [generating, setGenerating] = useState(false)
  const [generationError, setGenerationError] = useState<string | null>(null)
  const status = documentStatus(document, schemaAvailable)
  const isReady = document?.generation_status === "ready"
  const isSigned = document?.status === "signed"
  const canRegenerate = canManageDocuments &&
    schemaAvailable &&
    document?.status === "pending_signature" &&
    isReady
  const canRetry = canManageDocuments && schemaAvailable && (!document || !isReady)
  const baseUrl = `/api/documents/stock-assignments/${encodeURIComponent(assignmentId)}/signed-url`

  useEffect(() => {
    console.info("[stock-assignment-pdf-ui]", {
      event: "component_hydrated",
      documentMenuVisible: canManageDocuments && isReady,
      generateButtonVisible: canRetry,
      generationStatus: document?.generation_status || "missing",
    })
  }, [canManageDocuments, canRetry, document?.generation_status, isReady])

  async function retryGeneration() {
    if (generating) {
      console.info("[stock-assignment-pdf-ui]", { event: "click_ignored_loading" })
      return
    }
    console.info("[stock-assignment-pdf-ui]", { event: "retry_started" })
    setGenerationError(null)
    setGenerating(true)
    try {
      console.info("[stock-assignment-pdf-ui]", { event: "server_action_dispatch" })
      const result = await retryAssignmentDocumentAction(assignmentId)
      console.info("[stock-assignment-pdf-ui]", {
        event: "server_action_response",
        success: result.success,
        documentStatus: result.documentStatus || "unknown",
        diagnosticId: result.diagnosticId || null,
        hasError: Boolean(result.error),
      })
      if (!result.success) {
        const message = result.error || result.documentMessage || "La génération du document a échoué."
        setGenerationError(message)
        toast.error(message)
        return
      }
      setGenerationError(null)
      toast.success(
        result.documentStatus === "ready"
          ? "Document officiel généré et conservé dans le stockage privé."
          : "La génération du document est déjà en cours.",
      )
    } catch (error) {
      console.error("[stock-assignment-pdf-ui]", {
        event: "server_action_rejected",
        errorName: error instanceof Error ? error.name : "UnknownError",
      })
      const message = "Impossible de joindre le service de génération. Vérifiez la connexion puis réessayez."
      setGenerationError(message)
      toast.error(message)
    } finally {
      setGenerating(false)
      console.info("[stock-assignment-pdf-ui]", { event: "refresh_requested" })
      router.refresh()
    }
  }

  async function regeneratePdf() {
    if (generating || !canRegenerate || isSigned) return
    const confirmed = window.confirm(
      "Régénérer le document officiel avec le logo actuel de la filiale historique ? Le document existant ne sera remplacé qu’après une génération réussie.",
    )
    if (!confirmed) return

    setGenerationError(null)
    setGenerating(true)
    try {
      const result = await regenerateAssignmentDocumentAction(assignmentId)
      if (!result.success) {
        const message = result.error || result.documentMessage || "La régénération du document a échoué."
        setGenerationError(message)
        toast.error(message)
        return
      }
      toast.success(
        result.documentStatus === "generating"
          ? "Une régénération est déjà en cours."
          : "Document officiel régénéré. Les fichiers disponibles ont été actualisés.",
      )
    } catch {
      const message = "La régénération a échoué. Le document précédent reste disponible."
      setGenerationError(message)
      toast.error(message)
    } finally {
      setGenerating(false)
      router.refresh()
    }
  }

  async function uploadSignedPdf(file: File | undefined) {
    if (!file) return
    if (file.type.toLowerCase() !== "application/pdf" || file.size === 0 || file.size > MAX_DOCUMENT_DOWNLOAD_BYTES) {
      toast.error("Sélectionnez un fichier PDF valide de 25 Mo maximum.")
      if (fileInput.current) fileInput.current.value = ""
      return
    }

    setUploading(true)
    try {
      const body = new FormData()
      body.append("file", file)
      const response = await fetch(
        `/api/documents/stock-assignments/${encodeURIComponent(assignmentId)}/signed`,
        { method: "POST", body },
      )
      if (!response.ok) {
        const result = await response.json().catch(() => null)
        throw new Error(result?.error || "Impossible d’enregistrer le document signé.")
      }
      toast.success("Document signé enregistré.")
      router.refresh()
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Impossible d’enregistrer le document signé.")
    } finally {
      setUploading(false)
      if (fileInput.current) fileInput.current.value = ""
    }
  }

  return (
    <div className="flex min-w-0 flex-col items-start gap-1.5">
      <Badge variant="outline" className={status.className}>{status.label}</Badge>
      {canManageDocuments && (
        <div className="flex w-full flex-wrap items-center gap-1">
          {isReady && (
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  className="min-w-[112px] justify-between"
                >
                  <span className="flex items-center gap-1.5">
                    <FileText className="size-4" />
                    Document
                  </span>
                  <ChevronDown className="size-4" />
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent
                align="end"
                sideOffset={4}
                className="w-56 max-w-[calc(100vw-1rem)]"
              >
                <DropdownMenuItem asChild>
                  <a href={`${baseUrl}?variant=generated`} target="_blank" rel="noopener noreferrer">
                    <FileText className="size-4" />
                    Consulter
                  </a>
                </DropdownMenuItem>
                <DropdownMenuItem asChild>
                  <a
                    href={`${baseUrl}?variant=generated&download=1`}
                    target="_blank"
                    rel="noopener noreferrer"
                  >
                    <Download className="size-4" />
                    Télécharger
                  </a>
                </DropdownMenuItem>
                <DropdownMenuItem asChild>
                  <a
                    href={`${baseUrl}?variant=generated&format=docx&download=1`}
                    target="_blank"
                    rel="noopener noreferrer"
                  >
                    <Download className="size-4" />
                    DOCX officiel
                  </a>
                </DropdownMenuItem>
                <DropdownMenuItem asChild>
                  <a href={`${baseUrl}?variant=generated`} target="_blank" rel="noopener noreferrer">
                    <Printer className="size-4" />
                    Imprimer
                  </a>
                </DropdownMenuItem>
                {isSigned ? (
                  <>
                    <DropdownMenuSeparator />
                    <DropdownMenuItem asChild>
                      <a href={`${baseUrl}?variant=signed`} target="_blank" rel="noopener noreferrer">
                        <FileText className="size-4" />
                        Consulter le PDF signé
                      </a>
                    </DropdownMenuItem>
                    <DropdownMenuItem asChild>
                      <a
                        href={`${baseUrl}?variant=signed&download=1`}
                        target="_blank"
                        rel="noopener noreferrer"
                      >
                        <Download className="size-4" />
                        Télécharger le PDF signé
                      </a>
                    </DropdownMenuItem>
                  </>
                ) : (
                  <>
                    {canRegenerate && (
                      <>
                        <DropdownMenuSeparator />
                        <DropdownMenuItem
                          disabled={generating}
                          onSelect={() => void regeneratePdf()}
                        >
                          {generating
                            ? <Loader2 className="size-4 animate-spin" />
                            : <RefreshCw className="size-4" />}
                          {generating ? "Régénération…" : "Régénérer le document"}
                        </DropdownMenuItem>
                      </>
                    )}
                    <DropdownMenuSeparator />
                    <DropdownMenuItem
                      disabled={uploading}
                      onSelect={() => fileInput.current?.click()}
                    >
                      {uploading
                        ? <Loader2 className="size-4 animate-spin" />
                        : <Upload className="size-4" />}
                      Importer le PDF signé
                    </DropdownMenuItem>
                  </>
                )}
              </DropdownMenuContent>
              {!isSigned && (
                <input
                  ref={fileInput}
                  type="file"
                  accept="application/pdf,.pdf"
                  className="hidden"
                  onChange={(event) => void uploadSignedPdf(event.currentTarget.files?.[0])}
                />
              )}
            </DropdownMenu>
          )}
          {schemaAvailable && (!document || document.generation_status !== "ready") && (
            <Button
              type="button"
              size="sm"
              variant="outline"
              disabled={generating}
              onClick={() => {
                console.info("[stock-assignment-pdf-ui]", { event: "generate_button_clicked" })
                void retryGeneration()
              }}
            >
              {generating ? <Loader2 className="size-4 animate-spin" /> : <RefreshCw className="size-4" />}
              {!document
                ? "Générer"
                : document.generation_status === "generating"
                  ? "Vérifier / relancer"
                  : "Réessayer"}
            </Button>
          )}
          {generationError && (
            <p role="alert" className="w-full text-xs text-red-700">
                  {generationError}
            </p>
          )}
        </div>
      )}
    </div>
  )
}
