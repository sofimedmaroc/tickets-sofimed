import "server-only"

import { randomUUID } from "node:crypto"
import { readFile } from "node:fs/promises"
import { join } from "node:path"
import sharp from "sharp"

import {
  MAX_DOCUMENT_DOWNLOAD_BYTES,
  PRIVATE_DOCUMENT_BUCKET,
  isPrivateDocumentBucketAvailable,
  isSafePrivateReportPath,
} from "@/lib/document-security-rules"
import type { StockAssignmentDocument } from "@/types/database"
import { supabaseAdmin } from "@/lib/supabase-admin"
import { processDocxTemplateFromBuffer, replaceDocxPlaceholderImage } from "@/lib/services/docxProcessor"
import { convertDocxBufferToPdf } from "@/lib/services/pdfConverter"
import { recordStockAssignmentPdfDiagnostic } from "@/lib/stock-assignment-document-diagnostic-log"
import {
  getAssignmentDocumentRegenerationPolicy,
  isEligibleStockAssignmentDocumentSource,
  isUnsignedReadyAssignmentDocument,
  type StockAssignmentDocumentSnapshot,
} from "@/lib/stock-assignment-document-model"
import {
  getLocalSubsidiaryLogoPath,
  getSupabaseSubsidiaryAssetPath,
} from "@/lib/subsidiary-logo"

export type AssignmentDocumentGenerationResult =
  | { status: "ready"; documentId: string }
  | { status: "generating"; documentId: string }
  | { status: "failed"; documentId?: string; message: string }
  | { status: "unavailable"; message: string }

export type AssignmentDocumentRegenerationResult =
  | { status: "ready"; documentId: string }
  | { status: "generating"; documentId: string }
  | { status: "failed"; documentId?: string; message: string }
  | { status: "forbidden"; documentId: string; message: string }
  | { status: "unavailable"; message: string }

const DOCUMENT_COLUMNS =
  "id, assignment_id, document_reference, status, generation_status, document_snapshot, generated_file_path, signed_file_path, generated_at, generated_by, signed_at, signed_by, generation_started_at, generation_error, created_at, updated_at"
const STALE_GENERATION_TIMEOUT_MS = 10 * 60 * 1000
const MAX_SUBSIDIARY_LOGO_BYTES = 5 * 1024 * 1024

function diagnosticErrorCode(error: unknown): string {
  if (typeof error !== "object" || error === null || !("code" in error)) return "unknown"
  const code = error.code
  return typeof code === "string" && /^[A-Z0-9]{5}$/.test(code) ? code : "unknown"
}

function logDocumentDiagnostic(
  attemptId: string,
  event: string,
  details: Record<string, string | number | boolean | null> = {},
) {
  recordStockAssignmentPdfDiagnostic({
    diagnosticId: attemptId,
    event,
    stage: event,
  })
  console.info("[stock-assignment-pdf]", JSON.stringify({ attemptId, event, ...details }))
}

function isMissingDocumentTable(error: { code?: string; message?: string }) {
  return error.code === "PGRST205" ||
    (error.code === "42P01" && /stock_assignment_documents/i.test(error.message || ""))
}

function logoDataUri(image: Buffer): string {
  return `data:image/png;base64,${image.toString("base64")}`
}

async function loadLocalLogoDataUri(logoPath: string): Promise<string> {
  if (!/^\/logo\/[a-z0-9._-]+\.png$/i.test(logoPath)) {
    throw new Error("Invalid local subsidiary logo path")
  }
  const image = await readFile(join(process.cwd(), "public", logoPath.slice(1)))
  return logoDataUri(image)
}

async function loadUploadedSubsidiaryLogoDataUri(imageUrl: string): Promise<string | null> {
  const objectPath = getSupabaseSubsidiaryAssetPath(
    imageUrl,
    process.env.NEXT_PUBLIC_SUPABASE_URL,
  )
  if (!objectPath) return null

  const { data, error } = await supabaseAdmin.storage
    .from("assets")
    .download(objectPath)
  if (error) throw error
  if (!data) throw new Error("Subsidiary logo download returned no data")

  const source = Buffer.from(await data.arrayBuffer())
  if (source.length === 0 || source.length > MAX_SUBSIDIARY_LOGO_BYTES) {
    throw new Error("Subsidiary logo exceeds the supported size")
  }

  const normalized = await sharp(source, { limitInputPixels: 1_000_000 })
    .rotate()
    .png()
    .toBuffer()
  return logoDataUri(normalized)
}

async function loadCompanyLogoDataUri(): Promise<string> {
  return logoDataUri(await readFile(join(process.cwd(), "public", "logo.png")))
}

async function loadBeneficiaryLogoDataUri(
  subsidiaryName: string | null,
  attemptId: string,
): Promise<string> {
  if (subsidiaryName) {
    const { data: subsidiary, error } = await supabaseAdmin
      .from("subsidiaries")
      .select("image")
      .eq("name", subsidiaryName)
      .maybeSingle()

    if (error) {
      recordStockAssignmentPdfDiagnostic({
        diagnosticId: attemptId,
        event: "subsidiary_logo_lookup_failed",
        stage: "subsidiary_logo_lookup",
        error,
      })
      console.error("[stock-assignment-pdf]", JSON.stringify({
        attemptId,
        event: "subsidiary_logo_lookup_failed",
        errorCode: diagnosticErrorCode(error),
      }))
    } else if (subsidiary?.image) {
      try {
        const logo = await loadUploadedSubsidiaryLogoDataUri(subsidiary.image)
        if (logo) {
          logDocumentDiagnostic(attemptId, "beneficiary_logo_loaded", { source: "uploaded" })
          return logo
        }
      } catch (logoError) {
        recordStockAssignmentPdfDiagnostic({
          diagnosticId: attemptId,
          event: "subsidiary_logo_load_failed",
          stage: "subsidiary_logo_load",
          error: logoError,
        })
        console.error("[stock-assignment-pdf]", JSON.stringify({
          attemptId,
          event: "subsidiary_logo_load_failed",
          errorCode: diagnosticErrorCode(logoError),
        }))
      }
    }

    const localLogoPath = getLocalSubsidiaryLogoPath(subsidiaryName)
    if (localLogoPath) {
      try {
        const logo = await loadLocalLogoDataUri(localLogoPath)
        logDocumentDiagnostic(attemptId, "beneficiary_logo_loaded", { source: "local" })
        return logo
      } catch (logoError) {
        recordStockAssignmentPdfDiagnostic({
          diagnosticId: attemptId,
          event: "local_subsidiary_logo_load_failed",
          stage: "local_subsidiary_logo_load",
          error: logoError,
        })
        console.error("[stock-assignment-pdf]", JSON.stringify({
          attemptId,
          event: "local_subsidiary_logo_load_failed",
          errorCode: diagnosticErrorCode(logoError),
        }))
      }
    }
  }

  logDocumentDiagnostic(attemptId, "company_logo_fallback")
  return loadCompanyLogoDataUri()
}

async function renderAndUploadAssignmentDocument(
  snapshot: StockAssignmentDocumentSnapshot,
  attemptId: string,
  setStage: (stage: string) => void,
): Promise<{ primaryPath: string; docxPath: string }> {
  setStage("bucket_check")
  logDocumentDiagnostic(attemptId, "bucket_check_started")
  const { data: bucket, error: bucketError } =
    await supabaseAdmin.storage.getBucket(PRIVATE_DOCUMENT_BUCKET)
  if (!isPrivateDocumentBucketAvailable(bucket, bucketError)) {
    recordStockAssignmentPdfDiagnostic({
      diagnosticId: attemptId,
      event: "private_bucket_unavailable",
      stage: "bucket_check",
      error: bucketError || new Error("Private document storage is unavailable"),
    })
    console.error("[stock-assignment-pdf]", JSON.stringify({
      attemptId,
      event: "private_bucket_unavailable",
      errorCode: bucketError ? diagnosticErrorCode(bucketError) : null,
      bucketFound: Boolean(bucket),
      bucketIsPublic: bucket?.public ?? null,
    }))
    throw new Error("Private document storage is unavailable")
  }

  setStage("docx_render")
  const template = await readFile(join(process.cwd(), "public", "templates", "equipment-provision-official-dynamic.docx"))
  const date = new Intl.DateTimeFormat("fr-FR", {
    dateStyle: "short",
    timeZone: "Africa/Casablanca",
  }).format(new Date(snapshot.assignedAt))
  const docxData = {
    nom_complet: snapshot.collaborator.fullName,
    departement: snapshot.collaborator.department || "",
    fonction: snapshot.collaborator.jobTitle || "",
    societe: snapshot.collaborator.subsidiary || "",
    date,
    date_mise_service: date,
    product: [snapshot.equipment.brand, snapshot.equipment.model].filter(Boolean).join(" "),
    brand: snapshot.equipment.brand,
    marque: snapshot.equipment.brand,
    model: snapshot.equipment.model,
    serial_number: snapshot.equipment.serialNumber || "",
    serie: snapshot.equipment.serialNumber || "",
    imei_display: [snapshot.equipment.imei1, snapshot.equipment.imei2].filter(Boolean).join(" / "),
    accessories: [],
  }
  let docx = await processDocxTemplateFromBuffer(template, docxData)
  const logoBase64 = snapshot.branding.logoDataUri.match(/^data:image\/png;base64,(.+)$/)?.[1]
  if (!logoBase64) throw new Error("Beneficiary subsidiary logo is unavailable")
  docx = await replaceDocxPlaceholderImage(docx, "${subsidiary_logo}", Buffer.from(logoBase64, "base64"))
  if (docx.length === 0 || docx.length > MAX_DOCUMENT_DOWNLOAD_BYTES) {
    throw new Error("Generated assignment DOCX exceeds the supported size")
  }
  const docxPath = `reports/${randomUUID()}.docx`
  setStage("validate_storage_path")
  if (!isSafePrivateReportPath(docxPath)) {
    throw new Error("Generated assignment document path is invalid")
  }

  setStage("storage_upload")
  const { error: docxUploadError } = await supabaseAdmin.storage
    .from(PRIVATE_DOCUMENT_BUCKET)
    .upload(docxPath, docx, {
      contentType: "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
      upsert: false,
    })
  if (docxUploadError) {
    recordStockAssignmentPdfDiagnostic({
      diagnosticId: attemptId,
      event: "docx_storage_upload_failed",
      stage: "storage_upload",
      error: docxUploadError,
    })
    throw docxUploadError
  }

  let primaryPath = docxPath
  try {
    setStage("pdf_render")
    const pdf = await convertDocxBufferToPdf(docx)
    if (pdf.length === 0 || pdf.length > MAX_DOCUMENT_DOWNLOAD_BYTES) {
      throw new Error("Generated assignment PDF exceeds the supported size")
    }
    const pdfPath = `reports/${randomUUID()}.pdf`
    if (!isSafePrivateReportPath(pdfPath)) throw new Error("Generated assignment PDF path is invalid")
    const { error: pdfUploadError } = await supabaseAdmin.storage
      .from(PRIVATE_DOCUMENT_BUCKET)
      .upload(pdfPath, pdf, { contentType: "application/pdf", upsert: false })
    if (pdfUploadError) throw pdfUploadError
    primaryPath = pdfPath
    logDocumentDiagnostic(attemptId, "official_pdf_generated", { byteLength: pdf.length })
  } catch (pdfError) {
    logDocumentDiagnostic(attemptId, "official_pdf_unavailable_docx_preserved", {
      errorCode: diagnosticErrorCode(pdfError),
    })
  }

  return { primaryPath, docxPath }
}

async function loadSnapshot(
  assignmentId: string,
  documentReference: string,
  attemptId: string,
): Promise<StockAssignmentDocumentSnapshot> {
  logDocumentDiagnostic(attemptId, "assignment_read_started")
  const { data: assignment, error: assignmentError } = await supabaseAdmin
    .from("stock_assignments")
    .select("id, assignment_number, stock_model_id, user_id, equipment_id, status, ended_at, assigned_at, assigned_date, serial_number, imei_1, imei_2, condition, department, subsidiary")
    .eq("id", assignmentId)
    .maybeSingle()

  if (assignmentError) {
    recordStockAssignmentPdfDiagnostic({
      diagnosticId: attemptId,
      event: "assignment_read_failed",
      stage: "assignment_read",
      error: assignmentError,
    })
    console.error("[stock-assignment-pdf]", JSON.stringify({
      attemptId,
      event: "assignment_read_failed",
      errorCode: diagnosticErrorCode(assignmentError),
    }))
    throw assignmentError
  }
  if (!assignment || !isEligibleStockAssignmentDocumentSource({
    status: assignment.status,
    endedAt: assignment.ended_at,
    equipmentId: assignment.equipment_id,
  })) {
    logDocumentDiagnostic(attemptId, "assignment_not_eligible", {
      found: Boolean(assignment),
      status: assignment?.status || "missing",
      ended: Boolean(assignment?.ended_at),
      hasEquipment: Boolean(assignment?.equipment_id),
    })
    throw new Error("Assignment is not eligible for document generation")
  }

  logDocumentDiagnostic(attemptId, "snapshot_source_reads_started")
  const [profileResult, modelResult, equipmentResult] = await Promise.all([
    supabaseAdmin
      .from("profiles")
      .select("id, full_name, department, job_title")
      .eq("id", assignment.user_id)
      .maybeSingle(),
    supabaseAdmin
      .from("stock_models")
      .select("id, name, brand, model, model_number, category_id")
      .eq("id", assignment.stock_model_id)
      .maybeSingle(),
    supabaseAdmin
      .from("stock_equipments")
      .select("id, model_id, equipment_number, serial_number, imei_1, imei_2, asset_condition")
      .eq("id", assignment.equipment_id)
      .maybeSingle(),
  ])

  if (profileResult.error || modelResult.error || equipmentResult.error) {
    recordStockAssignmentPdfDiagnostic({
      diagnosticId: attemptId,
      event: "snapshot_source_read_failed",
      stage: "snapshot_source_read",
      error: profileResult.error || modelResult.error || equipmentResult.error,
    })
    console.error("[stock-assignment-pdf]", JSON.stringify({
      attemptId,
      event: "snapshot_source_read_failed",
      profileErrorCode: profileResult.error ? diagnosticErrorCode(profileResult.error) : null,
      modelErrorCode: modelResult.error ? diagnosticErrorCode(modelResult.error) : null,
      equipmentErrorCode: equipmentResult.error ? diagnosticErrorCode(equipmentResult.error) : null,
    }))
    throw profileResult.error || modelResult.error || equipmentResult.error
  }

  const profile = profileResult.data
  const model = modelResult.data
  const equipment = equipmentResult.data
  if (!profile || !model || !equipment || equipment.model_id !== model.id) {
    logDocumentDiagnostic(attemptId, "snapshot_source_incomplete", {
      hasProfile: Boolean(profile),
      hasModel: Boolean(model),
      hasEquipment: Boolean(equipment),
      equipmentModelMatches: Boolean(equipment && model && equipment.model_id === model.id),
    })
    throw new Error("Assignment document source data is incomplete")
  }

  logDocumentDiagnostic(attemptId, "category_read_started")
  const { data: category, error: categoryError } = await supabaseAdmin
    .from("stock_categories")
    .select("name")
    .eq("id", model.category_id)
    .maybeSingle()
  if (categoryError) {
    recordStockAssignmentPdfDiagnostic({
      diagnosticId: attemptId,
      event: "category_read_failed",
      stage: "category_read",
      error: categoryError,
    })
    console.error("[stock-assignment-pdf]", JSON.stringify({
      attemptId,
      event: "category_read_failed",
      errorCode: diagnosticErrorCode(categoryError),
    }))
    throw categoryError
  }

  logDocumentDiagnostic(attemptId, "snapshot_loaded", {
    assignmentState: assignment.status,
    hasCategory: Boolean(category),
  })
  const beneficiarySubsidiary = assignment.subsidiary?.trim() || null
  const beneficiaryLogo = await loadBeneficiaryLogoDataUri(beneficiarySubsidiary, attemptId)
  return {
    companyName: process.env.COMPANY_NAME?.trim() || "SOFIMED",
    documentReference,
    assignmentNumber: assignment.assignment_number,
    assignedAt: assignment.assigned_at || assignment.assigned_date,
    branding: {
      logoDataUri: beneficiaryLogo,
    },
    collaborator: {
      fullName: profile.full_name,
      employeeId: null,
      department: assignment.department || profile.department || null,
      jobTitle: profile.job_title || null,
      subsidiary: beneficiarySubsidiary,
    },
    equipment: {
      category: category?.name || null,
      brand: model.brand,
      model: model.model || model.name,
      modelReference: model.model_number || null,
      inventoryNumber: equipment.equipment_number,
      serialNumber: assignment.serial_number || equipment.serial_number,
      imei1: assignment.imei_1 || equipment.imei_1,
      imei2: assignment.imei_2 || equipment.imei_2,
      condition: assignment.condition || equipment.asset_condition,
    },
  }
}

async function getOrCreateDocument(
  assignmentId: string,
  actorId: string,
  attemptId: string,
): Promise<StockAssignmentDocument | { status: "unavailable"; message: string }> {
  logDocumentDiagnostic(attemptId, "metadata_lookup_started")
  const { data: existing, error: existingError } = await supabaseAdmin
    .from("stock_assignment_documents")
    .select(DOCUMENT_COLUMNS)
    .eq("assignment_id", assignmentId)
    .maybeSingle()

  if (existingError) {
    if (isMissingDocumentTable(existingError)) {
      recordStockAssignmentPdfDiagnostic({
        diagnosticId: attemptId,
        event: "metadata_table_missing",
        stage: "metadata_lookup",
        error: existingError,
      })
      logDocumentDiagnostic(attemptId, "metadata_table_missing", {
        errorCode: diagnosticErrorCode(existingError),
      })
      return { status: "unavailable", message: "La migration des documents d’affectation n’est pas encore déployée." }
    }
    recordStockAssignmentPdfDiagnostic({
      diagnosticId: attemptId,
      event: "metadata_read_failed",
      stage: "metadata_read",
      error: existingError,
    })
    console.error("[stock-assignment-pdf]", JSON.stringify({
      attemptId,
      event: "metadata_read_failed",
      errorCode: diagnosticErrorCode(existingError),
    }))
    throw existingError
  }
  if (existing) {
    logDocumentDiagnostic(attemptId, "metadata_found", {
      generationStatus: existing.generation_status,
      documentStatus: existing.status,
    })
    return existing
  }

  logDocumentDiagnostic(attemptId, "metadata_absent_create_start")
  const documentReference = `MAD-${assignmentId.toUpperCase()}`
  const snapshot = await loadSnapshot(assignmentId, documentReference, attemptId)
  logDocumentDiagnostic(attemptId, "metadata_insert_started")
  const { data: created, error: createError } = await supabaseAdmin
    .from("stock_assignment_documents")
    .insert({
      assignment_id: assignmentId,
      document_reference: documentReference,
      document_snapshot: snapshot,
      generated_by: actorId,
    })
    .select(DOCUMENT_COLUMNS)
    .single()

  if (!createError && created) {
    logDocumentDiagnostic(attemptId, "metadata_created")
    return created
  }
  if (createError?.code === "23505") {
    recordStockAssignmentPdfDiagnostic({
      diagnosticId: attemptId,
      event: "metadata_insert_conflict",
      stage: "metadata_insert",
      error: createError,
    })
    logDocumentDiagnostic(attemptId, "metadata_insert_conflict", {
      errorCode: createError.code,
    })
    const { data: raced, error: racedError } = await supabaseAdmin
      .from("stock_assignment_documents")
      .select(DOCUMENT_COLUMNS)
      .eq("assignment_id", assignmentId)
      .maybeSingle()
    if (racedError) {
      recordStockAssignmentPdfDiagnostic({
        diagnosticId: attemptId,
        event: "metadata_race_read_failed",
        stage: "metadata_race_read",
        error: racedError,
      })
      console.error("[stock-assignment-pdf]", JSON.stringify({
        attemptId,
        event: "metadata_race_read_failed",
        errorCode: diagnosticErrorCode(racedError),
      }))
      throw racedError
    }
    if (raced) {
      logDocumentDiagnostic(attemptId, "metadata_race_reused", {
        generationStatus: raced.generation_status,
      })
      return raced
    }
  }
  if (createError && isMissingDocumentTable(createError)) {
    recordStockAssignmentPdfDiagnostic({
      diagnosticId: attemptId,
      event: "metadata_table_missing_on_insert",
      stage: "metadata_insert",
      error: createError,
    })
    logDocumentDiagnostic(attemptId, "metadata_table_missing_on_insert", {
      errorCode: diagnosticErrorCode(createError),
    })
    return { status: "unavailable", message: "La migration des documents d’affectation n’est pas encore déployée." }
  }
  if (createError) {
    recordStockAssignmentPdfDiagnostic({
      diagnosticId: attemptId,
      event: "metadata_insert_failed",
      stage: "metadata_insert",
      error: createError,
    })
    console.error("[stock-assignment-pdf]", JSON.stringify({
      attemptId,
      event: "metadata_insert_failed",
      errorCode: diagnosticErrorCode(createError),
    }))
    throw createError
  }
  throw new Error("Assignment document record could not be created")
}

export async function generateStockAssignmentDocument(
  assignmentId: string,
  actorId: string,
  trigger: "assignment" | "reassignment" | "manual_retry" = "manual_retry",
  diagnosticId = randomUUID(),
): Promise<AssignmentDocumentGenerationResult> {
  const attemptId = diagnosticId
  logDocumentDiagnostic(attemptId, "generation_started", { trigger })
  let documentOrResult: StockAssignmentDocument | { status: "unavailable"; message: string }
  try {
    documentOrResult = await getOrCreateDocument(assignmentId, actorId, attemptId)
  } catch (error) {
    recordStockAssignmentPdfDiagnostic({
      diagnosticId: attemptId,
      event: "document_record_failed",
      stage: "document_record",
      error,
    })
    console.error("[stock-assignment-pdf]", JSON.stringify({
      attemptId,
      event: "document_record_failed",
      errorCode: diagnosticErrorCode(error),
    }))
    throw error
  }
  if ("message" in documentOrResult) {
    logDocumentDiagnostic(attemptId, "generation_unavailable")
    return documentOrResult
  }

  const document = documentOrResult
  const regenerationPolicy = getAssignmentDocumentRegenerationPolicy({
    status: document.status,
    generationStatus: document.generation_status,
    generatedFilePath: document.generated_file_path,
  })
  if (regenerationPolicy === "preserve_signed") {
    logDocumentDiagnostic(attemptId, "signed_document_preserved")
    return { status: "ready", documentId: document.id }
  }
  if (regenerationPolicy === "reuse_ready") {
    logDocumentDiagnostic(attemptId, "already_ready")
    return { status: "ready", documentId: document.id }
  }

  const now = new Date().toISOString()
  const staleBefore = new Date(Date.now() - STALE_GENERATION_TIMEOUT_MS).toISOString()
  const { error: staleGenerationError } = await supabaseAdmin
    .from("stock_assignment_documents")
    .update({
      generation_status: "failed",
      generation_started_at: null,
      generation_error: "generation_timeout",
      updated_at: now,
    })
    .eq("id", document.id)
    .eq("generation_status", "generating")
    .eq("status", "pending_signature")
    .is("signed_file_path", null)
    .lt("generation_started_at", staleBefore)
  if (staleGenerationError) {
    recordStockAssignmentPdfDiagnostic({
      diagnosticId: attemptId,
      event: "stale_generation_recovery_failed",
      stage: "stale_generation_recovery",
      error: staleGenerationError,
    })
    console.error("[stock-assignment-pdf]", JSON.stringify({
      attemptId,
      event: "stale_generation_recovery_failed",
      errorCode: diagnosticErrorCode(staleGenerationError),
    }))
    throw staleGenerationError
  }

  logDocumentDiagnostic(attemptId, "generation_claim_start")
  const { data: claimed, error: claimError } = await supabaseAdmin
    .from("stock_assignment_documents")
    .update({
      generation_status: "generating",
      generation_started_at: now,
      generation_error: null,
      updated_at: now,
    })
    .eq("id", document.id)
    .eq("status", "pending_signature")
    .is("signed_file_path", null)
    .in("generation_status", ["pending", "failed"])
    .select(DOCUMENT_COLUMNS)
    .maybeSingle()

  if (claimError) {
    recordStockAssignmentPdfDiagnostic({
      diagnosticId: attemptId,
      event: "generation_claim_failed",
      stage: "generation_claim",
      error: claimError,
    })
    console.error("[stock-assignment-pdf]", JSON.stringify({
      attemptId,
      event: "generation_claim_failed",
      errorCode: diagnosticErrorCode(claimError),
    }))
    throw claimError
  }
  if (!claimed) {
    const { data: current, error: currentError } = await supabaseAdmin
      .from("stock_assignment_documents")
      .select(DOCUMENT_COLUMNS)
      .eq("id", document.id)
      .single()
    if (currentError) {
      recordStockAssignmentPdfDiagnostic({
        diagnosticId: attemptId,
        event: "generation_state_read_failed",
        stage: "generation_state_read",
        error: currentError,
      })
      console.error("[stock-assignment-pdf]", JSON.stringify({
        attemptId,
        event: "generation_state_read_failed",
        errorCode: diagnosticErrorCode(currentError),
      }))
      throw currentError
    }
    if (current.generation_status === "ready" && current.generated_file_path) {
      logDocumentDiagnostic(attemptId, "already_ready_after_claim")
      return { status: "ready", documentId: current.id }
    }
    logDocumentDiagnostic(attemptId, "generation_already_running", {
      generationStatus: current.generation_status,
    })
    return { status: "generating", documentId: current.id }
  }

  let uploadedPath: string | null = null
  let uploadedDocxPath: string | null = null
  let stage = "bucket_check"
  try {
    let snapshot = claimed.document_snapshot as StockAssignmentDocumentSnapshot
    if (!snapshot || typeof snapshot !== "object") {
      throw new Error("Assignment document snapshot is unavailable")
    }
    if (
      typeof snapshot.branding?.logoDataUri !== "string" ||
      !snapshot.branding.logoDataUri.startsWith("data:image/")
    ) {
      stage = "branding_snapshot_update"
      const logo = await loadBeneficiaryLogoDataUri(
        snapshot.collaborator?.subsidiary ?? null,
        attemptId,
      )
      snapshot = {
        ...snapshot,
        branding: { logoDataUri: logo },
      }
      const { data: brandingUpdated, error: brandingUpdateError } = await supabaseAdmin
        .from("stock_assignment_documents")
        .update({
          document_snapshot: snapshot,
          updated_at: new Date().toISOString(),
        })
        .eq("id", document.id)
        .eq("status", "pending_signature")
        .eq("generation_status", "generating")
        .is("signed_file_path", null)
        .select("id")
        .maybeSingle()
      if (brandingUpdateError) throw brandingUpdateError
      if (!brandingUpdated) {
        throw new Error("Assignment document changed while saving its branding snapshot")
      }
      logDocumentDiagnostic(attemptId, "branding_snapshot_updated")
    }
    const uploadedDocument = await renderAndUploadAssignmentDocument(
      snapshot,
      attemptId,
      (nextStage) => { stage = nextStage },
    )
    uploadedPath = uploadedDocument.primaryPath
    uploadedDocxPath = uploadedDocument.docxPath
    snapshot = { ...snapshot, generatedDocxPath: uploadedDocxPath }

    stage = "metadata_ready_update"
    const generatedAt = new Date().toISOString()
    logDocumentDiagnostic(attemptId, "metadata_ready_update_started")
    const { data: ready, error: readyError } = await supabaseAdmin
      .from("stock_assignment_documents")
      .update({
        document_snapshot: snapshot,
        generation_status: "ready",
        generated_file_path: uploadedPath,
        generated_at: generatedAt,
        generation_started_at: null,
        generation_error: null,
        updated_at: generatedAt,
      })
      .eq("id", document.id)
      .eq("status", "pending_signature")
      .eq("generation_status", "generating")
      .is("signed_file_path", null)
      .select("id")
      .maybeSingle()

    if (readyError) {
      recordStockAssignmentPdfDiagnostic({
       diagnosticId: attemptId,
       event: "metadata_ready_update_failed",
       stage: "metadata_ready_update",
       error: readyError,
      })
      console.error("[stock-assignment-pdf]", JSON.stringify({
        attemptId,
        event: "metadata_ready_update_failed",
        errorCode: diagnosticErrorCode(readyError),
      }))
      throw readyError
    }
    if (!ready) throw new Error("Assignment document generation claim was lost")
    logDocumentDiagnostic(attemptId, "generation_ready")
    return { status: "ready", documentId: document.id }
  } catch (error) {
    recordStockAssignmentPdfDiagnostic({
      diagnosticId: attemptId,
      event: "generation_failed",
      stage,
      error,
    })
    console.error("[stock-assignment-pdf]", JSON.stringify({
      attemptId,
      event: "generation_failed",
      stage,
      errorCode: diagnosticErrorCode(error),
      errorName: error instanceof Error ? error.name : "UnknownError",
    }))
    if (uploadedPath || uploadedDocxPath) {
      const { error: cleanupError } = await supabaseAdmin.storage
        .from(PRIVATE_DOCUMENT_BUCKET)
        .remove([...new Set([uploadedPath, uploadedDocxPath].filter((path): path is string => Boolean(path)))])
      if (cleanupError) {
        recordStockAssignmentPdfDiagnostic({
          diagnosticId: attemptId,
          event: "storage_cleanup_failed",
          stage: "storage_cleanup",
          error: cleanupError,
        })
        console.error("[stock-assignment-pdf]", JSON.stringify({
          attemptId,
          event: "storage_cleanup_failed",
          errorCode: diagnosticErrorCode(cleanupError),
        }))
      }
    }

    const failedAt = new Date().toISOString()
    const { error: markFailedError } = await supabaseAdmin
      .from("stock_assignment_documents")
      .update({
        generation_status: "failed",
        generation_started_at: null,
        generation_error: "pdf_generation_failed",
        updated_at: failedAt,
      })
      .eq("id", document.id)
      .eq("status", "pending_signature")
      .eq("generation_status", "generating")
      .is("signed_file_path", null)
    if (markFailedError) {
      recordStockAssignmentPdfDiagnostic({
        diagnosticId: attemptId,
        event: "metadata_failed_update_failed",
        stage: "metadata_failed_update",
        error: markFailedError,
      })
      console.error("[stock-assignment-pdf]", JSON.stringify({
        attemptId,
        event: "metadata_failed_update_failed",
        errorCode: diagnosticErrorCode(markFailedError),
      }))
    }
    return {
      status: "failed",
      documentId: document.id,
      message: "L’affectation est enregistrée, mais le PDF n’a pas pu être généré. Réessayez depuis l’historique.",
    }
  }
}

export async function regenerateStockAssignmentDocument(
  assignmentId: string,
  diagnosticId = randomUUID(),
): Promise<AssignmentDocumentRegenerationResult> {
  const attemptId = diagnosticId
  logDocumentDiagnostic(attemptId, "regeneration_started")
  let stage = "metadata_lookup"
  let document: StockAssignmentDocument | null = null
  let originalFilePath: string | null = null
  let claimedAt: string | null = null
  let uploadedPath: string | null = null
  let uploadedDocxPath: string | null = null

  try {
    const { data: existing, error: existingError } = await supabaseAdmin
          .from("stock_assignment_documents")
          .select(DOCUMENT_COLUMNS)
          .eq("assignment_id", assignmentId)
          .maybeSingle()
    if (existingError) throw existingError
    if (!existing) {
      return { status: "unavailable", message: "Aucun document d’affectation à régénérer." }
    }

    document = existing
    if (document.status === "signed" || document.signed_file_path) {
      logDocumentDiagnostic(attemptId, "signed_regeneration_blocked")
      return {
        status: "forbidden",
        documentId: document.id,
        message: "Un document signé ne peut pas être régénéré.",
      }
    }
    if (
      !isUnsignedReadyAssignmentDocument({
        status: document.status,
        generationStatus: document.generation_status,
      }) ||
      !isSafePrivateReportPath(document.generated_file_path)
    ) {
      return {
        status: "failed",
        documentId: document.id,
        message: "Seul un PDF prêt et en attente de signature peut être régénéré.",
      }
    }
    originalFilePath = document.generated_file_path

    if (document.generation_started_at) {
      const lockAge = Date.now() - Date.parse(document.generation_started_at)
      if (!Number.isFinite(lockAge) || lockAge < STALE_GENERATION_TIMEOUT_MS) {
        logDocumentDiagnostic(attemptId, "regeneration_already_running")
        return { status: "generating", documentId: document.id }
      }
    }

    stage = "regeneration_claim"
    claimedAt = new Date().toISOString()
    let claimQuery = supabaseAdmin
          .from("stock_assignment_documents")
          .update({
            generation_started_at: claimedAt,
            updated_at: claimedAt,
          })
          .eq("id", document.id)
          .eq("status", "pending_signature")
          .eq("generation_status", "ready")
          .eq("generated_file_path", originalFilePath)
          .is("signed_file_path", null)
    claimQuery = document.generation_started_at
      ? claimQuery.eq("generation_started_at", document.generation_started_at)
      : claimQuery.is("generation_started_at", null)
    const { data: claimed, error: claimError } = await claimQuery
      .select("id")
      .maybeSingle()
    if (claimError) throw claimError
    if (!claimed) {
      const { data: current, error: currentError } = await supabaseAdmin
            .from("stock_assignment_documents")
            .select(DOCUMENT_COLUMNS)
            .eq("id", document.id)
            .maybeSingle()
      if (currentError) throw currentError
      if (!current) {
        return { status: "unavailable", message: "Le document d’affectation est introuvable." }
      }
      if (current.status === "signed" || current.signed_file_path) {
        return {
          status: "forbidden",
          documentId: current.id,
          message: "Un document signé ne peut pas être régénéré.",
        }
      }
      if (
        current.generation_status === "ready" &&
        current.generated_file_path &&
        current.generation_started_at
      ) {
        return { status: "generating", documentId: current.id }
      }
      if (current.generation_status === "ready" && current.generated_file_path) {
        return { status: "ready", documentId: current.id }
      }
      return {
        status: "failed",
        documentId: current.id,
        message: "Le document a changé. Actualisez la page avant de réessayer.",
      }
    }

    stage = "historical_logo_lookup"
    const snapshotValue: unknown = document.document_snapshot
    if (
      !snapshotValue ||
      typeof snapshotValue !== "object" ||
      Array.isArray(snapshotValue)
    ) {
      throw new Error("Historical assignment snapshot is incomplete")
    }
    const snapshot = snapshotValue as StockAssignmentDocumentSnapshot
    if (!snapshot.collaborator || !snapshot.documentReference) {
      throw new Error("Historical assignment snapshot is incomplete")
    }
    const subsidiaryName = snapshot.collaborator.subsidiary?.trim() || null
    const refreshedSnapshot: StockAssignmentDocumentSnapshot = {
      ...snapshot,
      branding: {
        logoDataUri: await loadBeneficiaryLogoDataUri(subsidiaryName, attemptId),
      },
    }
    logDocumentDiagnostic(attemptId, "historical_snapshot_branding_resolved")

    const uploadedDocument = await renderAndUploadAssignmentDocument(
      refreshedSnapshot,
      attemptId,
      (nextStage) => { stage = nextStage },
    )
    uploadedPath = uploadedDocument.primaryPath
    uploadedDocxPath = uploadedDocument.docxPath
    const regeneratedSnapshot: StockAssignmentDocumentSnapshot = {
      ...refreshedSnapshot,
      generatedDocxPath: uploadedDocxPath,
    }

    stage = "regeneration_metadata_commit"
    const regeneratedAt = new Date().toISOString()
    const { data: updated, error: updateError } = await supabaseAdmin
          .from("stock_assignment_documents")
          .update({
            document_snapshot: regeneratedSnapshot,
            generated_file_path: uploadedPath,
            generated_at: regeneratedAt,
            generation_started_at: null,
            generation_error: null,
            updated_at: regeneratedAt,
          })
          .eq("id", document.id)
          .eq("status", "pending_signature")
          .eq("generation_status", "ready")
          .eq("generated_file_path", originalFilePath)
          .eq("generation_started_at", claimedAt)
          .is("signed_file_path", null)
          .select("id")
          .maybeSingle()
    if (updateError) throw updateError
    if (!updated) throw new Error("Assignment document changed during regeneration")

    const previousFilePath = originalFilePath
    const previousDocxPath = snapshot.generatedDocxPath
    uploadedPath = null
    uploadedDocxPath = null
    claimedAt = null
    logDocumentDiagnostic(attemptId, "regeneration_ready")

    const { error: cleanupError } = await supabaseAdmin.storage
      .from(PRIVATE_DOCUMENT_BUCKET)
      .remove([...new Set([previousFilePath, previousDocxPath].filter((path): path is string => Boolean(path)))])
    if (cleanupError) {
      recordStockAssignmentPdfDiagnostic({
        diagnosticId: attemptId,
        event: "previous_pdf_cleanup_failed",
        stage: "previous_pdf_cleanup",
        error: cleanupError,
      })
      console.error("[stock-assignment-pdf]", JSON.stringify({
        attemptId,
        event: "previous_pdf_cleanup_failed",
        errorCode: diagnosticErrorCode(cleanupError),
      }))
    }

    return { status: "ready", documentId: document.id }
  } catch (error) {
    recordStockAssignmentPdfDiagnostic({
      diagnosticId: attemptId,
      event: "regeneration_failed",
      stage,
      error,
    })
    console.error("[stock-assignment-pdf]", JSON.stringify({
      attemptId,
      event: "regeneration_failed",
      stage,
      errorCode: diagnosticErrorCode(error),
      errorName: error instanceof Error ? error.name : "UnknownError",
    }))

    if (uploadedPath || uploadedDocxPath) {
      const { error: cleanupError } = await supabaseAdmin.storage
        .from(PRIVATE_DOCUMENT_BUCKET)
        .remove([...new Set([uploadedPath, uploadedDocxPath].filter((path): path is string => Boolean(path)))])
      if (cleanupError) {
        recordStockAssignmentPdfDiagnostic({
          diagnosticId: attemptId,
          event: "regenerated_pdf_cleanup_failed",
          stage: "regenerated_pdf_cleanup",
          error: cleanupError,
        })
      }
    }

    if (document && originalFilePath && claimedAt) {
      const { error: unlockError } = await supabaseAdmin
            .from("stock_assignment_documents")
            .update({
              generation_started_at: null,
              updated_at: new Date().toISOString(),
            })
            .eq("id", document.id)
            .eq("status", "pending_signature")
            .eq("generation_status", "ready")
            .eq("generated_file_path", originalFilePath)
            .eq("generation_started_at", claimedAt)
            .is("signed_file_path", null)
      if (unlockError) {
        recordStockAssignmentPdfDiagnostic({
          diagnosticId: attemptId,
          event: "regeneration_unlock_failed",
          stage: "regeneration_unlock",
          error: unlockError,
        })
      }
    }

    return {
      status: "failed",
      documentId: document?.id,
      message: "La régénération a échoué. Le PDF précédent est conservé et reste disponible.",
    }
  }
}
