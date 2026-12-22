"use server"

import { revalidatePath } from "next/cache"

import { getCurrentUserProfile } from "@/app/dashboard/_actions"
import { supabaseAdmin } from "@/lib/supabase-admin"

export async function reconcileStockAssignmentAction(assignmentId: string, equipmentId: string) {
  const profile = await getCurrentUserProfile()
  if (!profile || profile.is_active !== true || profile.role !== "admin") {
    return { success: false as const, error: "Cette opération est réservée aux administrateurs actifs." }
  }
  if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(assignmentId) ||
      !/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(equipmentId)) {
    return { success: false as const, error: "Identifiant d’affectation ou d’équipement invalide." }
  }

  const { error } = await supabaseAdmin.rpc("reconcile_stock_assignment", {
    p_assignment_id: assignmentId,
    p_equipment_id: equipmentId,
    p_actor_id: profile.id,
  })
  if (error) {
    const message = error.message || "Échec du rapprochement."
    if (/already reconciled|already has an active assignment|already has an unclosed assignment|already mapped|decision already exists|changed during/i.test(message)) {
      return { success: false as const, error: "Conflit : l’affectation ou l’équipement a déjà été rapproché ou attribué. Actualisez la page et vérifiez les données." }
    }
    if (/does not exist/i.test(message)) {
      return { success: false as const, error: "L’affectation ou l’équipement sélectionné n’existe plus." }
    }
    if (/model|serial|IMEI/i.test(message)) {
      return { success: false as const, error: `Rapprochement refusé : ${message}` }
    }
    if (/function.*does not exist|schema cache/i.test(message)) {
      return { success: false as const, error: "La fonction SQL de rapprochement n’est pas encore déployée sur cette base." }
    }
    return { success: false as const, error: message }
  }

  revalidatePath("/dashboard/stock")
  revalidatePath("/dashboard/stock/assignments")
  revalidatePath("/dashboard/stock/equipments")
  revalidatePath("/dashboard/stock/history")
  revalidatePath("/dashboard/stock/models")
  return { success: true as const }
}
