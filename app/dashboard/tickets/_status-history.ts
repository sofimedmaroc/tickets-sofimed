"use server"

import { supabaseAdmin } from "@/lib/supabase-admin"
import { getCurrentUserId } from "./_actions"

export type StatusHistoryEvent = {
  id: string
  status: string
  changedAt: string
  actor: string
}

export async function getTicketStatusHistory(ticketId: string): Promise<
  | { success: true; events: StatusHistoryEvent[]; status: string; confirmed: boolean }
  | { success: false; error: string }
> {
  const userId = await getCurrentUserId()
  if (!userId) return { success: false, error: "Authentification requise." }

  const [{ data: user, error: userError }, { data: ticket, error: ticketError }] = await Promise.all([
    supabaseAdmin.from("profiles").select("role").eq("id", userId).maybeSingle(),
    supabaseAdmin.from("tickets").select("status, created_by").eq("id", ticketId).maybeSingle(),
  ])
  if (userError || ticketError) {
    console.error("Error checking status history permissions:", userError || ticketError)
    return { success: false, error: "Impossible de vérifier vos autorisations." }
  }
  if (!ticket || !user || (user.role !== "admin" && ticket.created_by !== userId)) {
    return { success: false, error: "Vous n’êtes pas autorisé à consulter ce suivi." }
  }

  const { data: logs, error } = await supabaseAdmin
    .from("logs")
    .select("id, action, created_at, user_id, user_email, metadata, changes")
    .eq("entity_type", "ticket")
    .eq("entity_id", ticketId)
    .in("action", ["ticket_status_transition", "ticket_resolution_confirmed"])
    .order("created_at", { ascending: true })
  if (error) {
    console.error("Error loading ticket status history:", error)
    return { success: false, error: "Impossible de charger l’historique des statuts." }
  }

  const confirmationIds = logs
    .filter((log) => log.action === "ticket_resolution_confirmed" && log.user_id)
    .map((log) => log.user_id)
  let names = new Map<string, string>()
  if (confirmationIds.length) {
    const { data: profiles, error: profilesError } = await supabaseAdmin
      .from("profiles").select("id, full_name, email").in("id", confirmationIds)
    if (profilesError) {
      console.error("Error loading confirmation authors:", profilesError)
      return { success: false, error: "Impossible de charger les auteurs de l’historique." }
    }
    names = new Map(profiles.map((profile) => [profile.id, profile.full_name || profile.email]))
  }

  const events: StatusHistoryEvent[] = []
  for (const log of logs) {
    const status = log.action === "ticket_resolution_confirmed"
      ? "validated"
      : log.changes?.status?.new
    if (typeof status !== "string") {
      console.error("Invalid ticket status history entry:", log.id)
      return { success: false, error: "L’historique des statuts contient une entrée invalide." }
    }
    events.push({
      id: log.id,
      status,
      changedAt: log.created_at,
      actor: log.metadata?.actor_name || names.get(log.user_id) || log.user_email || "Auteur inconnu",
    })
  }
  return {
    success: true,
    status: ticket.status,
    confirmed: logs.some((log) => log.action === "ticket_resolution_confirmed"),
    events,
  }
}
