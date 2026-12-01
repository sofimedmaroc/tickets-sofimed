"use client"

import { useEffect, useState } from "react"
import {
  CalendarDays,
  Check,
  CircleCheck,
  CircleDot,
  Clock3,
  History,
  Hourglass,
  Loader2,
  UserRound,
  Wrench,
} from "lucide-react"
import { getTicketStatusHistory, type StatusHistoryEvent } from "@/app/dashboard/tickets/_status-history"
import { getTicketStatusStyle, getTicketTrackingStatus, TICKET_STATUS_LABELS, TICKET_STATUS_STYLES, isTicketStatus } from "@/shared/ticket-status"
import { useRouter } from "next/navigation"

// Dans le suivi, "En cours de traitement" est vert et l'étape finale vert foncé.
const TRACKING_COLORS: Record<string, string> = { processing: "#22c55e", validated: "#166534" }

const steps = [
  { key: "open", label: TICKET_STATUS_LABELS.open, icon: CircleDot },
  { key: "in_progress", label: TICKET_STATUS_LABELS.in_progress, icon: Clock3 },
  { key: "processing", label: TICKET_STATUS_LABELS.processing, icon: Wrench },
  { key: "resolved", label: TICKET_STATUS_LABELS.resolved, icon: Hourglass },
  { key: "validated", label: "Validé", icon: CircleCheck },
]

export function TicketStatusTracking({ ticketId, status, confirmed }: {
  ticketId: string
  status: string
  confirmed: boolean
}) {
  const [events, setEvents] = useState<StatusHistoryEvent[]>([])
  const [latest, setLatest] = useState<{ status: string; confirmed: boolean } | null>(null)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const router = useRouter()

  useEffect(() => {
    let active = true
    let inFlight = false
    const refresh = async (initial: boolean) => {
      if (inFlight) return
      inFlight = true
      if (initial) setLoading(true)
      try {
        const result = await getTicketStatusHistory(ticketId)
        if (!active) return
        if (result.success) {
          setEvents(result.events)
          setLatest({ status: result.status, confirmed: result.confirmed })
          setError(null)
          if (result.status !== status || result.confirmed !== confirmed) router.refresh()
        } else {
          setError(result.error)
        }
      } catch (failure) {
        console.error("Error refreshing ticket status history:", failure)
        if (active) setError("Impossible de charger l’historique des statuts.")
      } finally {
        inFlight = false
        if (active) setLoading(false)
      }
    }
    void refresh(true)
    const interval = setInterval(() => {
      if (document.visibilityState === "visible") void refresh(false)
    }, 10000)
    return () => {
      active = false
      clearInterval(interval)
    }
  }, [ticketId, status, confirmed, router])

  // This component no longer renders anything
  return null
}
