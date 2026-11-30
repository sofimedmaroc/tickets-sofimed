export const TICKET_STATUS_LABELS = {
  open: "Ouvert",
  in_progress: "En attente de traitement",
  processing: "En cours de traitement",
  resolved: "En attente de validation",
  closed: "Fermé",
} as const

export type TicketStatus = keyof typeof TICKET_STATUS_LABELS

export type WorkTicketStatus = "open" | "in_progress" | "processing" | "resolved"

export function isWorkTicketStatus(value: string): value is WorkTicketStatus {
  return value === "open" || value === "in_progress" || value === "processing" || value === "resolved"
}

export function isTicketConversationClosed(status: string): boolean {
  return status === "closed"
}

export function isTicketResolutionValidated(status: string, confirmed: boolean): boolean {
  return status === "resolved" && confirmed
}

// A ticket closed by its requester is validated, as is a resolved ticket the requester confirmed.
export function getTicketTrackingStatus(status: string, confirmed: boolean): string {
  return status === "closed" || (confirmed && status === "resolved") ? "validated" : status
}

// Single palette for every ticket status badge, chart and counter in the app.
export const TICKET_STATUS_STYLES = {
  open: { badge: "border-blue-200 bg-blue-50 text-blue-700", color: "#2563eb" },
  in_progress: { badge: "border-orange-200 bg-orange-50 text-orange-700", color: "#f97316" },
  processing: { badge: "border-violet-200 bg-violet-50 text-violet-700", color: "#8b5cf6" },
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
  status: WorkTicketStatus,
): WorkTicketStatus | null {
  if (status === "open") return "in_progress"
  if (status === "in_progress") return "processing"
  if (status === "processing") return "resolved"
  return null
}

export function isTicketStatus(value: string): value is TicketStatus {
  return Object.prototype.hasOwnProperty.call(TICKET_STATUS_LABELS, value)
}

export function canTransitionTicket(
  from: string,
  to: string,
  role: string | null | undefined,
  isCreator: boolean,
): to is TicketStatus {
  if (from === "open" && to === "in_progress") return role === "admin"
  if (from === "in_progress" && to === "processing") return role === "admin"
  if (from === "processing" && to === "resolved") return role === "admin"
  if (from === "resolved" && to === "closed") return isCreator
  return false
}
