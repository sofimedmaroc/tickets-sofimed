// Stored Supabase values stay unchanged; only the displayed labels are mapped here.
export const TICKET_STATUS_LABELS = {
  open: "Ouvert",
  pending: "En attente de traitement",
  in_progress: "En cours de traitement",
  resolved: "Traitement terminé",
  closed: "Validé",
} as const

export type TicketStatus = keyof typeof TICKET_STATUS_LABELS

// Display order of the tracking steps.
export const TICKET_STATUS_FLOW = ["open", "pending", "in_progress", "resolved", "closed"] as const

// Legacy tickets stored as "processing" are shown and handled as "in_progress".
export function normalizeTicketStatus(status: string): string {
  return status === "processing" ? "in_progress" : status
}

export type WorkTicketStatus = "open" | "pending" | "in_progress"

export function isWorkTicketStatus(value: string): value is WorkTicketStatus {
  const status = normalizeTicketStatus(value)
  return status === "open" || status === "pending" || status === "in_progress"
}

export function isTicketConversationClosed(status: string): boolean {
  return status === "closed"
}

export function isTicketResolutionValidated(status: string, confirmed: boolean): boolean {
  return status === "resolved" && confirmed
}

// A ticket closed by its requester is validated, as is a resolved ticket the requester confirmed.
export function getTicketTrackingStatus(status: string, confirmed: boolean): string {
  return status === "closed" || (confirmed && status === "resolved") ? "validated" : normalizeTicketStatus(status)
}

// Single palette for every ticket status badge, chart and counter in the app.
export const TICKET_STATUS_STYLES = {
  open: { badge: "border-blue-200 bg-blue-50 text-blue-700", color: "#2563eb" },
  pending: { badge: "border-orange-200 bg-orange-50 text-orange-700", color: "#f97316" },
  in_progress: { badge: "border-violet-200 bg-violet-50 text-violet-700", color: "#8b5cf6" },
  resolved: { badge: "border-yellow-300 bg-yellow-50 text-yellow-800", color: "#eab308" },
  validated: { badge: "border-green-200 bg-green-50 text-green-700", color: "#16a34a" },
} as const

const NEUTRAL_STATUS_STYLE = { badge: "border-slate-200 bg-slate-100 text-slate-700", color: "#94a3b8" }

export function getTicketStatusStyle(status: string, confirmed = false): { badge: string; color: string } {
  const key = getTicketTrackingStatus(status, confirmed)
  return Object.prototype.hasOwnProperty.call(TICKET_STATUS_STYLES, key)
    ? TICKET_STATUS_STYLES[key as keyof typeof TICKET_STATUS_STYLES]
    : NEUTRAL_STATUS_STYLE
}

export function getNextWorkTicketStatus(
  status: WorkTicketStatus | "processing",
): TicketStatus | null {
  const current = normalizeTicketStatus(status)
  if (current === "open") return "pending"
  if (current === "pending") return "in_progress"
  if (current === "in_progress") return "resolved"
  return null
}

export function isTicketStatus(value: string): value is TicketStatus {
  return Object.prototype.hasOwnProperty.call(TICKET_STATUS_LABELS, value)
}

// Tracking bar steps map to stored statuses; the "validated" step is stored as "closed".
export function getTicketStatusForStep(step: string): TicketStatus | null {
  if (step === "validated") return "closed"
  return isTicketStatus(step) ? step : null
}

// Only the ticket creator validates a resolution, so administrators cannot select "closed".
export function canAdminSetTicketStatus(
  from: string,
  to: string,
  role: string | null | undefined,
): to is TicketStatus {
  return role === "admin" && isTicketStatus(to) && to !== "closed" && normalizeTicketStatus(from) !== to
}

export function canTransitionTicket(
  from: string,
  to: string,
  role: string | null | undefined,
  isCreator: boolean,
): to is TicketStatus {
  const current = normalizeTicketStatus(from)
  if (current === "open" && to === "pending") return role === "admin"
  if (current === "pending" && to === "in_progress") return role === "admin"
  if (current === "in_progress" && to === "resolved") return role === "admin"
  if (from === "resolved" && to === "closed") return isCreator
  return false
}
