"use server"

import { randomUUID } from "node:crypto"
import { revalidatePath } from "next/cache"

import { requireStockAdmin, requireStockManagerOrAdmin } from "@/lib/stock-security"
import {
  assignPhysicalEquipment,
  createPhysicalEquipment,
  reassignPhysicalEquipment,
  returnPhysicalEquipment,
  updatePhysicalEquipment,
} from "@/lib/stock"
import {
  generateStockAssignmentDocument,
  regenerateStockAssignmentDocument,
} from "@/lib/stock-assignment-document-service"
import { recordStockAssignmentPdfDiagnostic } from "@/lib/stock-assignment-document-diagnostic-log"
import { isStockAssignmentId } from "@/lib/stock-assignment-document-model"
import type { StockOperationalStatus } from "@/lib/stock-types"

export type StockActionResult = {
  success: boolean
  error?: string
  id?: string
  documentStatus?: "ready" | "generating" | "failed" | "unavailable"
  documentMessage?: string
  diagnosticId?: string
}

function messageForSqlUnavailable(error: unknown) {
  const message = error instanceof Error ? error.message : "Erreur inconnue."
  if (
    /function.*does not exist|Could not find the function|schema cache/i.test(message)
  ) {
    return "Les fonctions SQL transactionnelles ne sont pas encore déployées sur Supabase. Aucune donnée n'a été modifiée."
  }
  return message
}

function optional(formData: FormData, key: string) {
  return formData.get(key)?.toString().trim() || undefined
}

export async function createEquipmentAction(formData: FormData): Promise<StockActionResult> {
  try {
    await requireStockAdmin()
    const id = await createPhysicalEquipment({
      modelId: formData.get("model_id")?.toString() || "",
      equipmentNumber: optional(formData, "equipment_number"),
      serialNumber: optional(formData, "serial_number"),
      imei1: optional(formData, "imei_1"),
      imei2: optional(formData, "imei_2"),
      ipAddress: optional(formData, "ip_address"),
      condition: optional(formData, "asset_condition"),
      status: (formData.get("operational_status")?.toString() || "unconfirmed") as StockOperationalStatus,
      presenceConfirmed: formData.get("presence_confirmed") === "true",
      serialVerified: formData.get("serial_verified") === "true",
      subsidiaryId: optional(formData, "subsidiary_id"),
      location: optional(formData, "location"),
      acquisitionDate: optional(formData, "acquisition_date"),
      comment: optional(formData, "comment"),
    })

    revalidatePath("/dashboard/stock")
    revalidatePath("/dashboard/stock/equipments")
    return { success: true, id }
  } catch (error) {
    return { success: false, error: messageForSqlUnavailable(error) }
  }
}

export async function assignEquipmentAction(formData: FormData): Promise<StockActionResult> {
  try {
    const actor = await requireStockAdmin()
    const id = await assignPhysicalEquipment({
      equipmentId: formData.get("equipment_id")?.toString() || "",
      collaboratorId: formData.get("collaborator_id")?.toString() || "",
      subsidiaryId: formData.get("subsidiary_id")?.toString() || "",
      location: optional(formData, "location"),
      comment: optional(formData, "comment"),
    })

    let documentStatus: StockActionResult["documentStatus"] = "failed"
    let documentMessage: string | undefined
    try {
      const document = await generateStockAssignmentDocument(id, actor.id, "assignment")
      documentStatus = document.status
      if (document.status === "failed" || document.status === "unavailable") {
        documentMessage = document.message
      } else if (document.status === "generating") {
        documentMessage = "La génération du document est déjà en cours."
      }
    } catch (error) {
      console.error("[stock-assignment-pdf] automatic_assignment_generation_failed", {
        errorName: error instanceof Error ? error.name : "UnknownError",
      })
      documentMessage =
        "L’affectation est enregistrée, mais le document officiel n’a pas pu être généré. Réessayez depuis l’historique."
    }

    revalidatePath("/dashboard/stock")
    revalidatePath("/dashboard/stock/equipments")
    revalidatePath("/dashboard/stock/assignments")
    revalidatePath("/dashboard/stock/history")
    return { success: true, id, documentStatus, documentMessage }
  } catch (error) {
    return { success: false, error: messageForSqlUnavailable(error) }
  }
}

export async function retryAssignmentDocumentAction(
  assignmentId: string,
): Promise<StockActionResult> {
  const diagnosticId = randomUUID()
  let stage = "authorization"
  recordStockAssignmentPdfDiagnostic({
    diagnosticId,
    event: "server_action_received",
    stage,
  })
  console.info("[stock-assignment-pdf-action]", {
    event: "server_action_received",
    diagnosticId,
  })
  try {
    const actor = await requireStockManagerOrAdmin()
    stage = "validate_assignment"
    if (!isStockAssignmentId(assignmentId)) {
      recordStockAssignmentPdfDiagnostic({
        diagnosticId,
        event: "invalid_assignment_reference",
        stage,
      })
      console.warn("[stock-assignment-pdf-action]", {
        event: "invalid_assignment_reference",
        diagnosticId,
      })
      return {
        success: false,
        documentStatus: "failed",
        diagnosticId,
        error: `Référence d’affectation invalide. Référence de diagnostic : ${diagnosticId}.`,
      }
    }

    stage = "generate_document"
    recordStockAssignmentPdfDiagnostic({
      diagnosticId,
      event: "generator_invoked",
      stage,
    })
    console.info("[stock-assignment-pdf-action]", {
      event: "generator_invoked",
      diagnosticId,
    })
    const result = await generateStockAssignmentDocument(
      assignmentId,
      actor.id,
      "manual_retry",
      diagnosticId,
    )
    recordStockAssignmentPdfDiagnostic({
      diagnosticId,
      event: "generator_returned",
      stage,
    })
    console.info("[stock-assignment-pdf-action]", {
      event: "generator_returned",
      status: result.status,
      diagnosticId,
    })
    stage = "refresh_assignment_history"
    recordStockAssignmentPdfDiagnostic({
      diagnosticId,
      event: "revalidation_started",
      stage,
    })
    revalidatePath("/dashboard/stock/assignments")
    recordStockAssignmentPdfDiagnostic({
      diagnosticId,
      event: "server_action_response_ready",
      stage,
    })
    console.info("[stock-assignment-pdf-action]", {
      event: "server_action_response_ready",
      diagnosticId,
    })
    return {
      success: result.status === "ready" || result.status === "generating",
      id: result.status === "unavailable" ? undefined : result.documentId,
      documentStatus: result.status,
      documentMessage: "message" in result ? result.message : undefined,
      diagnosticId,
      error: result.status === "failed" || result.status === "unavailable"
        ? `${result.message} Référence de diagnostic : ${diagnosticId}.`
        : undefined,
    }
  } catch (error) {
    recordStockAssignmentPdfDiagnostic({
      diagnosticId,
      event: "server_action_failed",
      stage,
      error,
    })
    console.error("[stock-assignment-pdf-action]", {
      event: "server_action_failed",
      stage,
      errorName: error instanceof Error ? error.name : "UnknownError",
      diagnosticId,
    })
    const message = stage === "authorization"
      ? "Accès refusé : seuls les administrateurs et gestionnaires actifs peuvent générer ce document."
      : "La génération du document a échoué côté serveur. Consultez les journaux avec la référence de diagnostic."
    return {
      success: false,
      documentStatus: "failed",
      documentMessage: message,
      diagnosticId,
      error: `${message} Référence de diagnostic : ${diagnosticId}.`,
    }
  }
}

export async function regenerateAssignmentDocumentAction(
  assignmentId: string,
): Promise<StockActionResult> {
  const diagnosticId = randomUUID()
  let stage = "authorization"
  recordStockAssignmentPdfDiagnostic({
    diagnosticId,
    event: "regeneration_action_received",
    stage,
  })

  try {
    await requireStockManagerOrAdmin()
    stage = "validate_assignment"
    if (!isStockAssignmentId(assignmentId)) {
      return {
        success: false,
        documentStatus: "failed",
        diagnosticId,
        error: `Référence d’affectation invalide. Référence de diagnostic : ${diagnosticId}.`,
      }
    }

    stage = "regenerate_document"
    const result = await regenerateStockAssignmentDocument(assignmentId, diagnosticId)
    revalidatePath("/dashboard/stock/assignments")
    const status = result.status === "forbidden" ? "failed" : result.status
    const isSuccessful = result.status === "ready" || result.status === "generating"
    const error = "message" in result &&
      (result.status === "failed" || result.status === "forbidden" || result.status === "unavailable")
      ? `${result.message} Référence de diagnostic : ${diagnosticId}.`
      : undefined

    recordStockAssignmentPdfDiagnostic({
      diagnosticId,
      event: "regeneration_action_completed",
      stage,
    })
    return {
      success: isSuccessful,
      id: "documentId" in result ? result.documentId : undefined,
      documentStatus: status,
      documentMessage: "message" in result ? result.message : undefined,
      diagnosticId,
      error,
    }
  } catch (error) {
    recordStockAssignmentPdfDiagnostic({
      diagnosticId,
      event: "regeneration_action_failed",
      stage,
      error,
    })
    console.error("[stock-assignment-pdf-action]", {
      event: "regeneration_action_failed",
      stage,
      errorName: error instanceof Error ? error.name : "UnknownError",
      diagnosticId,
    })
    const message = stage === "authorization"
      ? "Accès refusé : seuls les administrateurs et gestionnaires actifs peuvent régénérer ce document."
      : "La régénération du document officiel a échoué. Le document précédent n’a pas été remplacé."
    return {
      success: false,
      documentStatus: "failed",
      documentMessage: message,
      diagnosticId,
      error: `${message} Référence de diagnostic : ${diagnosticId}.`,
    }
  }
}

export async function updateEquipmentAction(formData: FormData): Promise<StockActionResult> {
  try {
    await requireStockAdmin()
    const id = await updatePhysicalEquipment({
      equipmentId: formData.get("equipment_id")?.toString() || "",
      equipmentNumber: optional(formData, "equipment_number"),
      serialNumber: optional(formData, "serial_number"),
      imei1: optional(formData, "imei_1"),
      imei2: optional(formData, "imei_2"),
      ipAddress: optional(formData, "ip_address"),
      condition: optional(formData, "asset_condition"),
      status: optional(formData, "operational_status") as StockOperationalStatus | undefined,
      presenceConfirmed: formData.get("presence_confirmed") === "true",
      serialVerified: formData.get("serial_verified") === "true",
      subsidiaryId: optional(formData, "subsidiary_id"),
      location: optional(formData, "location"),
      acquisitionDate: optional(formData, "acquisition_date"),
      comment: optional(formData, "comment"),
    })
    revalidatePath("/dashboard/stock")
    revalidatePath("/dashboard/stock/equipments")
    revalidatePath("/dashboard/stock/history")
    return { success: true, id }
  } catch (error) {
    return { success: false, error: messageForSqlUnavailable(error) }
  }
}

export async function returnEquipmentAction(formData: FormData): Promise<StockActionResult> {
  try {
    await requireStockAdmin()
    const id = await returnPhysicalEquipment({
      assignmentId: formData.get("assignment_id")?.toString() || "",
      condition: formData.get("return_condition")?.toString() || "",
      nextStatus: (formData.get("new_status")?.toString() || "maintenance") as
        | "available"
        | "maintenance"
        | "out_of_service"
        | "retired"
        | "lost",
      location: optional(formData, "location"),
      comment: optional(formData, "comment"),
    })
    revalidatePath("/dashboard/stock")
    revalidatePath("/dashboard/stock/equipments")
    revalidatePath("/dashboard/stock/assignments")
    revalidatePath("/dashboard/stock/history")
    return { success: true, id }
  } catch (error) {
    return { success: false, error: messageForSqlUnavailable(error) }
  }
}

export async function reassignEquipmentAction(formData: FormData): Promise<StockActionResult> {
  try {
    const actor = await requireStockAdmin()
    const id = await reassignPhysicalEquipment({
      assignmentId: formData.get("assignment_id")?.toString() || "",
      collaboratorId: formData.get("collaborator_id")?.toString() || "",
      subsidiaryId: formData.get("subsidiary_id")?.toString() || "",
      location: optional(formData, "location"),
      comment: optional(formData, "comment"),
    })
    let documentStatus: StockActionResult["documentStatus"] = "failed"
    let documentMessage: string | undefined
    try {
      const document = await generateStockAssignmentDocument(id, actor.id, "reassignment")
      documentStatus = document.status
      if (document.status === "failed" || document.status === "unavailable") {
        documentMessage = document.message
      } else if (document.status === "generating") {
        documentMessage = "La génération du document est déjà en cours."
      }
    } catch (error) {
      console.error("[stock-assignment-pdf] automatic_reassignment_generation_failed", {
        errorName: error instanceof Error ? error.name : "UnknownError",
      })
      documentMessage =
        "La réaffectation est enregistrée, mais le document officiel n’a pas pu être généré. Réessayez depuis l’historique."
    }
    revalidatePath("/dashboard/stock")
    revalidatePath("/dashboard/stock/equipments")
    revalidatePath("/dashboard/stock/assignments")
    revalidatePath("/dashboard/stock/history")
    return { success: true, id, documentStatus, documentMessage }
  } catch (error) {
    return { success: false, error: messageForSqlUnavailable(error) }
  }
}

