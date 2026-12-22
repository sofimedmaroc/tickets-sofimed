"use server"

import { revalidatePath } from "next/cache"

import { getCurrentUserProfile } from "@/app/dashboard/_actions"
import {
  assignPhysicalEquipment,
  createPhysicalEquipment,
  reassignPhysicalEquipment,
  returnPhysicalEquipment,
  updatePhysicalEquipment,
} from "@/lib/stock"
import type { StockOperationalStatus } from "@/lib/stock-types"

export type StockActionResult = {
  success: boolean
  error?: string
  id?: string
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

async function assertCanWrite() {
  const profile = await getCurrentUserProfile()
  if (!profile || profile.is_active !== true || profile.role !== "admin") {
    throw new Error("Cette opération est réservée aux administrateurs actifs.")
  }
  return profile
}

function optional(formData: FormData, key: string) {
  return formData.get(key)?.toString().trim() || undefined
}

export async function createEquipmentAction(formData: FormData): Promise<StockActionResult> {
  try {
    await assertCanWrite()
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
    await assertCanWrite()
    const id = await assignPhysicalEquipment({
      equipmentId: formData.get("equipment_id")?.toString() || "",
      collaboratorId: formData.get("collaborator_id")?.toString() || "",
      subsidiaryId: formData.get("subsidiary_id")?.toString() || "",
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

export async function updateEquipmentAction(formData: FormData): Promise<StockActionResult> {
  try {
    await assertCanWrite()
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
    await assertCanWrite()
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
    await assertCanWrite()
    const id = await reassignPhysicalEquipment({
      assignmentId: formData.get("assignment_id")?.toString() || "",
      collaboratorId: formData.get("collaborator_id")?.toString() || "",
      subsidiaryId: formData.get("subsidiary_id")?.toString() || "",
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

