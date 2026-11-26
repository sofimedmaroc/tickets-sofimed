export const TICKET_STATUS_LABELS = {
  open: "Ouvert",
  in_progress: "En cours",
  resolved: "En traité",
  closed: "Fermé",
} as const

export type TicketStatus = keyof typeof TICKET_STATUS_LABELS

export type WorkTicketStatus = "open" | "in_progress" | "resolved"

export function isWorkTicketStatus(value: string): value is WorkTicketStatus {
  return value === "open" || value === "in_progress" || value === "resolved"
}

export function isTicketConversationClosed(status: string): boolean {
  return status === "closed"
}

export function getNextWorkTicketStatus(
  status: WorkTicketStatus,
): WorkTicketStatus | null {
  if (status === "open") return "in_progress"
  if (status === "in_progress") return "resolved"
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
  if (from === "in_progress" && to === "resolved") return role === "admin"
  if (from === "resolved" && to === "closed") return isCreator
  return false
}
