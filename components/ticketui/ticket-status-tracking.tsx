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

  const currentStatus = latest?.status ?? status
  const current = getTicketTrackingStatus(currentStatus, latest?.confirmed ?? confirmed)
  const currentIndex = steps.findIndex((step) => step.key === current)
  const currentLabel = steps[currentIndex]?.label
    ?? (isTicketStatus(currentStatus) ? TICKET_STATUS_LABELS[currentStatus] : currentStatus)

  return (
    <section className="space-y-5 p-4 sm:p-6">
      <div className="rounded-2xl border border-slate-200 bg-slate-50/80 p-4 sm:p-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h3 className="text-sm font-bold text-slate-900">Progression du ticket</h3>
            <p className="mt-1 text-xs text-slate-500">Suivez les étapes de votre demande.</p>
          </div>
          <span
            style={{ backgroundColor: TRACKING_COLORS[current] ?? getTicketStatusStyle(current).color }}
            className="inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-semibold text-white"
          >
            {currentLabel}
          </span>
        </div>

        <ol className="mt-5 sm:flex" aria-label="Étapes du ticket">
          {steps.map((step, index) => {
            const complete = currentIndex >= 0 && index < currentIndex
            const active = index === currentIndex
            const colored = complete || active
            const accent = TRACKING_COLORS[step.key] ?? TICKET_STATUS_STYLES[step.key as keyof typeof TICKET_STATUS_STYLES].color
            const Icon = complete ? Check : step.icon
            return (
              <li key={step.key} aria-current={active ? "step" : undefined} className="relative flex min-h-16 gap-3 last:min-h-0 sm:min-h-0 sm:flex-1 sm:flex-col sm:items-center sm:gap-2 sm:text-center">
                {index < steps.length - 1 && (
                  <span
                    className={`absolute left-5 top-10 h-[calc(100%-2.5rem)] w-0.5 sm:left-1/2 sm:top-5 sm:h-0.5 sm:w-full ${complete ? "" : "bg-slate-200"}`}
                    style={complete ? { backgroundColor: accent, opacity: 0.45 } : undefined}
                    aria-hidden="true"
                  />
                )}
                <span
                  style={colored ? { backgroundColor: accent, borderColor: accent } : undefined}
                  className={`relative z-10 grid size-10 shrink-0 place-items-center rounded-full border-2 ${colored ? "text-white" : "border-slate-200 bg-white text-slate-400"} ${active ? "shadow-md" : ""}`}>
                  <Icon className="size-4" aria-hidden="true" />
                </span>
                <span className="min-w-0 pt-0.5 sm:px-1 sm:pt-0">
                  <span style={colored ? { color: accent } : undefined} className={`block text-sm leading-tight ${colored ? "font-bold" : "font-medium text-slate-500"}`}>
                    {step.label}
                  </span>
                  <span style={colored ? { color: accent } : undefined} className={`mt-1 block text-xs ${colored ? "font-semibold" : "text-slate-400"}`}>
                    {active ? "Étape actuelle" : complete ? "Terminée" : "À venir"}
                  </span>
                </span>
              </li>
            )
          })}
        </ol>
      </div>

      <div>
        <div className="flex items-center gap-2">
          <span className="grid size-8 place-items-center rounded-lg bg-blue-50 text-blue-600">
            <History className="size-4" aria-hidden="true" />
          </span>
          <h3 className="text-sm font-bold text-slate-900">Historique des changements</h3>
        </div>
        {loading && <p className="mt-3 flex items-center gap-2 text-sm text-slate-500"><Loader2 className="size-4 animate-spin" /> Chargement...</p>}
        {error && <p role="alert" className="mt-3 rounded-xl border border-rose-200 bg-rose-50 p-3 text-sm text-rose-700">{error}</p>}
        {!loading && !error && events.length === 0 && (
          <div className="mt-3 rounded-xl border border-dashed border-slate-200 bg-slate-50 px-4 py-5 text-center">
            <Clock3 className="mx-auto size-5 text-slate-400" aria-hidden="true" />
            <p className="mt-2 text-sm text-slate-500">Aucun changement enregistré depuis l’activation du suivi.</p>
          </div>
        )}
        {!loading && events.length > 0 && (
          <ol className="mt-3 max-h-56 space-y-2 overflow-y-auto pr-1">
            {events.map((event) => (
              <li key={event.id} className="flex items-start gap-3 rounded-xl border border-slate-100 bg-slate-50/70 px-3 py-3">
                <span className="mt-0.5 grid size-8 shrink-0 place-items-center rounded-full bg-white text-blue-600 ring-1 ring-slate-200">
                  <Check className="size-4" aria-hidden="true" />
                </span>
                <div className="min-w-0">
                  <p className="text-sm font-semibold text-slate-800">
                    {event.status === "validated" ? "Validé par le demandeur" : steps.find((step) => step.key === event.status)?.label || (isTicketStatus(event.status) ? TICKET_STATUS_LABELS[event.status] : event.status)}
                  </p>
                  <div className="mt-1.5 flex flex-wrap gap-x-4 gap-y-1 text-xs text-slate-500">
                    <span className="inline-flex items-center gap-1"><CalendarDays className="size-3.5" aria-hidden="true" /> {new Date(event.changedAt).toLocaleString("fr-FR")}</span>
                    <span className="inline-flex items-center gap-1 break-all"><UserRound className="size-3.5 shrink-0" aria-hidden="true" /> {event.actor}</span>
                  </div>
                </div>
              </li>
            ))}
          </ol>
        )}
        <p className="mt-3 text-xs leading-relaxed text-slate-500">Les changements antérieurs à l’activation du suivi peuvent ne pas être disponibles.</p>
      </div>
    </section>
  )
}
