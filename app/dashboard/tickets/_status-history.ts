"use server"

import { supabaseAdmin } from "@/lib/supabase-admin"
import { getCurrentUserId } from "./_actions"

export type StatusHistoryEvent = {
  id: string
  status: string
  changedAt: string
  actor: string
  participantCount: number
  participantNames: string[]
}

export async function getTicketStatusHistory(ticketId: string): Promise<
  | {
      success: true
      events: StatusHistoryEvent[]
      status: string
      confirmed: boolean
      createdAt: string
      creatorName: string
      openParticipantCount: number
    }
  | { success: false; error: string }
> {
  const userId = await getCurrentUserId()
  if (!userId) return { success: false, error: "Authentification requise." }

  const [
    { data: user, error: userError },
    { data: ticket, error: ticketError },
    { data: hasAccess, error: accessError },
  ] = await Promise.all([
    supabaseAdmin.from("profiles").select("role").eq("id", userId).maybeSingle(),
    supabaseAdmin
      .from("tickets")
      .select("status, created_by, created_at, participants")
      .eq("id", ticketId)
      .maybeSingle(),
    supabaseAdmin.rpc("can_user_access_ticket_simple", {
      p_ticket_id: ticketId,
      p_user_id: userId,
    }),
  ])
  if (userError || ticketError || accessError) {
    console.error("Error checking status history permissions:", userError || ticketError || accessError)
    return { success: false, error: "Impossible de vérifier vos autorisations." }
  }
  if (!ticket || !user || (user.role !== "admin" && !hasAccess)) {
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

  const actorIds = [...new Set([
    ticket.created_by,
    ...logs.map((log) => log.user_id).filter((id): id is string => Boolean(id)),
  ])]
  let names = new Map<string, string>()
  if (actorIds.length) {
    const { data: profiles, error: profilesError } = await supabaseAdmin
      .from("profiles")
      .select("id, full_name, email")
      .in("id", actorIds)
    if (profilesError) {
      console.error("Error loading confirmation authors:", profilesError)
      return { success: false, error: "Impossible de charger les auteurs de l’historique." }
    }
    names = new Map(profiles.map((profile) => [profile.id, profile.full_name || profile.email]))
  }

  const activeParticipantIds = new Set<string>()
  if (Array.isArray(ticket.participants)) {
    for (const participant of ticket.participants) {
      if (
        typeof participant === "object" &&
        participant !== null &&
        "type" in participant &&
        participant.type === "user" &&
        "value" in participant &&
        typeof participant.value === "string"
      ) {
        activeParticipantIds.add(participant.value)
      }
    }
  }

  const participantActionsByStatus = new Map<string, Set<string>>()
  for (const log of logs) {
    if (log.user_id && activeParticipantIds.has(log.user_id)) {
      const eventStatus = log.action === "ticket_resolution_confirmed"
        ? "validated"
        : log.changes?.status?.new
      if (typeof eventStatus === "string") {
        const stage = eventStatus === "closed" || eventStatus === "validated"
          ? "validated"
          : eventStatus === "processing"
            ? "in_progress"
            : eventStatus
        const actors = participantActionsByStatus.get(stage) ?? new Set<string>()
        actors.add(log.user_id)
        participantActionsByStatus.set(stage, actors)
      }
    }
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
    const stageActors = participantActionsByStatus.get(
      status === "closed" || status === "validated"
        ? "validated"
        : status === "processing"
          ? "in_progress"
          : status,
    ) ?? new Set<string>()
    events.push({
      id: log.id,
      status,
      changedAt: log.created_at,
      actor: log.metadata?.actor_name || names.get(log.user_id) || log.user_email || "Auteur inconnu",
      participantCount: stageActors.size,
      participantNames: [...stageActors].map((id) => names.get(id) || "Utilisateur"),
    })
  }
  return {
    success: true,
    status: ticket.status,
    confirmed: ticket.status === "closed" || logs.some((log) => log.action === "ticket_resolution_confirmed"),
    createdAt: ticket.created_at,
    creatorName: names.get(ticket.created_by) || "Auteur inconnu",
    openParticipantCount: activeParticipantIds.has(ticket.created_by) ? 1 : 0,
    events,
  }
}
