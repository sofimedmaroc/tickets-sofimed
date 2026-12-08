"use client"

import { useMemo, useState } from "react"
import Link from "next/link"
import { ArrowRight, CalendarDays, ChevronLeft, ChevronRight, GitBranch } from "lucide-react"
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { TicketStatusTracking } from "@/components/ticketui/ticket-status-tracking"
import {
  getTicketStatusStyle,
  getTicketTrackingStatus,
  TICKET_STATUS_LABELS,
  TICKET_STATUS_STYLES,
  TICKET_TRACKING_STATUS_LABELS,
} from "@/shared/ticket-status"

export type CalendarTicket = {
  id: string
  ticket_number: string
  title: string
  status: string
  created_at: string
  due_date?: string | null
  resolution_confirmed: boolean
}

type View = "month" | "week" | "day"

const VIEWS: { key: View; label: string }[] = [
  { key: "month", label: "Mois" },
  { key: "week", label: "Semaine" },
  { key: "day", label: "Jour" },
]

const LEGEND = [
  { key: "open", label: TICKET_STATUS_LABELS.open },
  { key: "pending", label: TICKET_STATUS_LABELS.pending },
  { key: "in_progress", label: TICKET_STATUS_LABELS.in_progress },
  { key: "resolved", label: TICKET_STATUS_LABELS.resolved },
  { key: "awaiting_validation", label: TICKET_TRACKING_STATUS_LABELS.awaiting_validation },
  { key: "validated", label: TICKET_TRACKING_STATUS_LABELS.validated },
] as const

const WEEKDAYS = ["Lun", "Mar", "Mer", "Jeu", "Ven", "Sam", "Dim"]
const monthFormat = new Intl.DateTimeFormat("fr-FR", { month: "long", year: "numeric" })
const dayFormat = new Intl.DateTimeFormat("fr-FR", { weekday: "long", day: "numeric", month: "long", year: "numeric" })
const shortDayFormat = new Intl.DateTimeFormat("fr-FR", { weekday: "short", day: "numeric", month: "short" })
const fullDateFormat = new Intl.DateTimeFormat("fr-FR", { day: "2-digit", month: "long", year: "numeric" })

const dayKey = (date: Date) =>
  `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`

function startOfWeek(date: Date) {
  const start = new Date(date.getFullYear(), date.getMonth(), date.getDate())
  start.setDate(start.getDate() - ((start.getDay() + 6) % 7))
  return start
}

function addDays(date: Date, days: number) {
  const next = new Date(date)
  next.setDate(next.getDate() + days)
  return next
}

// Date prévue de traitement si elle existe, sinon date de création.
function getTicketDate(ticket: CalendarTicket) {
  const planned = ticket.due_date ? new Date(ticket.due_date) : null
  if (planned && !Number.isNaN(planned.getTime())) return { date: planned, planned: true }
  return { date: new Date(ticket.created_at), planned: false }
}

function statusLabel(status: string) {
  return (TICKET_TRACKING_STATUS_LABELS as Record<string, string>)[status]
    ?? (TICKET_STATUS_LABELS as Record<string, string>)[status]
    ?? status
}

export function TicketCalendar({ tickets }: { tickets: CalendarTicket[] }) {
  const [view, setView] = useState<View>("month")
  const [cursor, setCursor] = useState(() => new Date())
  const [selectedId, setSelectedId] = useState<string | null>(null)

  const byDay = useMemo(() => {
    const map = new Map<string, (CalendarTicket & { displayStatus: string; planned: boolean })[]>()
    for (const ticket of tickets) {
      const { date, planned } = getTicketDate(ticket)
      if (Number.isNaN(date.getTime())) continue
      const key = dayKey(date)
      const entry = { ...ticket, displayStatus: getTicketTrackingStatus(ticket.status, ticket.resolution_confirmed), planned }
      map.set(key, [...(map.get(key) ?? []), entry])
    }
    return map
  }, [tickets])

  const selected = tickets.find((ticket) => ticket.id === selectedId) ?? null
  const selectedDate = selected ? getTicketDate(selected) : null
  const todayKey = dayKey(new Date())

  const days = useMemo(() => {
    if (view === "day") return [new Date(cursor.getFullYear(), cursor.getMonth(), cursor.getDate())]
    if (view === "week") {
      const start = startOfWeek(cursor)
      return Array.from({ length: 7 }, (_, index) => addDays(start, index))
    }
    const start = startOfWeek(new Date(cursor.getFullYear(), cursor.getMonth(), 1))
    const end = new Date(cursor.getFullYear(), cursor.getMonth() + 1, 0)
    const count = Math.ceil((((end.getTime() - start.getTime()) / 86400000) + 1) / 7) * 7
    return Array.from({ length: count }, (_, index) => addDays(start, index))
  }, [view, cursor])

  function move(direction: -1 | 1) {
    setCursor((current) => {
      if (view === "month") return new Date(current.getFullYear(), current.getMonth() + direction, 1)
      return addDays(current, direction * (view === "week" ? 7 : 1))
    })
  }

  const title =
    view === "month"
      ? monthFormat.format(cursor)
      : view === "day"
        ? dayFormat.format(cursor)
        : `${shortDayFormat.format(days[0])} – ${shortDayFormat.format(days[6])}`

  function TicketChip({ ticket }: { ticket: CalendarTicket & { displayStatus: string } }) {
    const style = TICKET_STATUS_STYLES[ticket.displayStatus as keyof typeof TICKET_STATUS_STYLES]
    return (
      <button
        type="button"
        onClick={() => setSelectedId(ticket.id)}
        title={`${ticket.ticket_number} · ${ticket.title} · ${statusLabel(ticket.displayStatus)}`}
        style={style ? { backgroundColor: style.color } : undefined}
        className="flex w-full min-w-0 flex-col rounded-md bg-slate-500 px-1.5 py-1 text-left text-[11px] leading-tight text-white shadow-sm transition-opacity hover:opacity-90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-slate-900 focus-visible:ring-offset-1"
      >
        <span className="truncate font-bold">{ticket.ticket_number}</span>
        <span className="hidden truncate sm:block">{ticket.title}</span>
        {view !== "month" && <span className="truncate opacity-90">{statusLabel(ticket.displayStatus)}</span>}
      </button>
    )
  }

  return (
    <section className="min-w-0 overflow-hidden rounded-2xl border border-slate-200/70 bg-white shadow-sm" aria-label="Calendrier des tickets">
      <div className="flex flex-col gap-4 border-b border-slate-200 p-5 sm:p-6 lg:flex-row lg:items-center lg:justify-between">
        <div>
          <h2 className="flex items-center gap-2.5 text-base font-bold text-slate-900">
            <CalendarDays size={20} className="text-blue-600" aria-hidden="true" />
            Calendrier des tickets
          </h2>
          <p className="mt-1 text-sm text-slate-500">
            Placés à leur date prévue de traitement, ou à défaut à leur date de création.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex rounded-lg border border-slate-200 bg-slate-50 p-0.5" role="group" aria-label="Type d'affichage">
            {VIEWS.map((item) => (
              <button
                key={item.key}
                type="button"
                onClick={() => setView(item.key)}
                aria-pressed={view === item.key}
                className={`rounded-md px-3 py-1.5 text-xs font-semibold transition-colors ${view === item.key ? "bg-white text-blue-700 shadow-sm" : "text-slate-500 hover:text-slate-800"}`}
              >
                {item.label}
              </button>
            ))}
          </div>
          <button type="button" onClick={() => setCursor(new Date())} className="rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50">
            Aujourd’hui
          </button>
          <div className="inline-flex items-center gap-1">
            <button type="button" onClick={() => move(-1)} aria-label="Période précédente" className="grid size-8 place-items-center rounded-lg border border-slate-200 text-slate-600 hover:bg-slate-50">
              <ChevronLeft size={16} aria-hidden="true" />
            </button>
            <button type="button" onClick={() => move(1)} aria-label="Période suivante" className="grid size-8 place-items-center rounded-lg border border-slate-200 text-slate-600 hover:bg-slate-50">
              <ChevronRight size={16} aria-hidden="true" />
            </button>
          </div>
        </div>
      </div>

      <div className="p-3 sm:p-5">
        <p className="mb-3 text-sm font-bold capitalize text-slate-800" aria-live="polite">{title}</p>

        {view === "month" && (
          <div className="grid grid-cols-7 gap-px px-px pb-1 text-center text-[11px] font-semibold uppercase text-slate-500">
            {WEEKDAYS.map((day) => <span key={day}>{day}</span>)}
          </div>
        )}

        <div className={view === "month" ? "grid grid-cols-7 gap-px overflow-hidden rounded-xl border border-slate-200 bg-slate-200" : view === "week" ? "grid grid-cols-1 gap-2 sm:grid-cols-7" : "grid grid-cols-1 gap-2"}>
          {days.map((day) => {
            const key = dayKey(day)
            const items = byDay.get(key) ?? []
            const outside = view === "month" && day.getMonth() !== cursor.getMonth()
            const isToday = key === todayKey
            return (
              <div
                key={key}
                className={`min-w-0 bg-white p-1 sm:p-2 ${view === "month" ? "min-h-20 sm:min-h-28" : "min-h-24 rounded-xl border border-slate-200"} ${outside ? "bg-slate-50/80" : ""}`}
              >
                <p className={`mb-1 flex items-center gap-1 text-xs font-semibold ${outside ? "text-slate-300" : "text-slate-600"}`}>
                  <span className={isToday ? "grid size-6 place-items-center rounded-full bg-blue-600 text-white" : ""}>
                    {view === "month" ? day.getDate() : shortDayFormat.format(day)}
                  </span>
                </p>
                <div className="flex flex-col gap-1">
                  {items.map((ticket) => <TicketChip key={ticket.id} ticket={ticket} />)}
                </div>
                {view === "day" && items.length === 0 && (
                  <p className="py-6 text-center text-sm text-slate-400">Aucun ticket ce jour.</p>
                )}
              </div>
            )
          })}
        </div>

        <ul className="mt-4 flex flex-wrap gap-x-4 gap-y-2" aria-label="Légende des statuts">
          {LEGEND.map((item) => (
            <li key={item.key} className="inline-flex items-center gap-2 text-xs text-slate-600">
              <span className="size-3 rounded-sm" style={{ backgroundColor: TICKET_STATUS_STYLES[item.key].color }} aria-hidden="true" />
              {item.label}
            </li>
          ))}
        </ul>
      </div>

      <Dialog open={Boolean(selected)} onOpenChange={(open) => !open && setSelectedId(null)}>
        <DialogContent className="max-h-[90vh] overflow-y-auto rounded-2xl border-slate-200 shadow-2xl sm:max-w-3xl">
          {selected && selectedDate && (
            <>
              <DialogHeader className="rounded-t-2xl border-slate-100 bg-white pr-12">
                <DialogTitle className="flex items-center gap-2.5 text-lg text-slate-900">
                  <span className="grid size-9 shrink-0 place-items-center rounded-xl bg-blue-50 text-blue-600"><GitBranch className="size-4" aria-hidden="true" /></span>
                  Suivi du ticket
                </DialogTitle>
                <DialogDescription className="break-words pl-0 text-slate-500 sm:pl-[46px]">
                  <span className="font-semibold text-slate-700">{selected.ticket_number}</span> · {selected.title}
                </DialogDescription>
              </DialogHeader>
              <dl className="grid gap-3 rounded-xl border border-slate-100 bg-slate-50/60 p-4 text-sm sm:grid-cols-3">
                <div>
                  <dt className="text-xs text-slate-500">Statut actuel</dt>
                  <dd className="mt-1">
                    <span className={`inline-flex rounded-full border px-2.5 py-1 text-xs font-medium ${getTicketStatusStyle(selected.status, selected.resolution_confirmed).badge}`}>
                      {statusLabel(getTicketTrackingStatus(selected.status, selected.resolution_confirmed))}
                    </span>
                  </dd>
                </div>
                <div>
                  <dt className="text-xs text-slate-500">{selectedDate.planned ? "Date prévue de traitement" : "Date de création"}</dt>
                  <dd className="mt-1 font-medium text-slate-800">{fullDateFormat.format(selectedDate.date)}</dd>
                </div>
                <div className="sm:text-right">
                  <Link href={`/dashboard/tickets/${selected.id}`} className="inline-flex items-center gap-1 text-xs font-semibold text-blue-700 hover:text-blue-900">
                    Ouvrir le ticket <ArrowRight size={14} aria-hidden="true" />
                  </Link>
                </div>
              </dl>
              <TicketStatusTracking ticketId={selected.id} status={selected.status} confirmed={selected.resolution_confirmed} />
            </>
          )}
        </DialogContent>
      </Dialog>
    </section>
  )
}
