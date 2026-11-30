import "server-only"

import { supabaseAdmin } from "@/lib/supabase-admin"

export async function getConfirmedTicketIds(ticketIds: string[]): Promise<Set<string>> {
  const batches: string[][] = []
  for (let index = 0; index < ticketIds.length; index += 100) {
    batches.push(ticketIds.slice(index, index + 100))
  }

  const results = await Promise.all(batches.map((ids) =>
    supabaseAdmin
      .from("logs")
      .select("entity_id")
      .eq("action", "ticket_resolution_confirmed")
      .eq("entity_type", "ticket")
      .in("entity_id", ids),
  ))
  const error = results.find((result) => result.error)?.error
  if (error) {
    console.error("Error loading ticket resolution confirmations:", error)
    throw new Error("Impossible de charger les validations des tickets.")
  }

  return new Set(results.flatMap((result) =>
    (result.data ?? []).flatMap((log) => log.entity_id ? [log.entity_id] : []),
  ))
}
