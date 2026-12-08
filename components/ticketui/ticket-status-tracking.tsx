"use client"

import { useEffect, useRef, useState } from "react"
import toast from "react-hot-toast"
import {
  AnimatePresence,
  motion,
} from "framer-motion"
import {
  ArrowRight,
  CalendarDays,
  Check,
  Clock3,
  Flag,
  FolderOpen,
  Hourglass,
  Loader2,
  Settings,
  UserRound,
  Users,
} from "lucide-react"
import { getTicketStatusHistory, type StatusHistoryEvent } from "@/app/dashboard/tickets/_status-history"
import { setTicketStatusFromStep } from "@/app/dashboard/tickets/_actions"
import { canAdminSetTicketStatus, getTicketStatusForStep, getTicketTrackingStatus, getTicketTrackingStatusFlow, normalizeTicketStatus, TICKET_STATUS_LABELS, TICKET_STATUS_STYLES, TICKET_TRACKING_STATUS_LABELS } from "@/shared/ticket-status"
import { useRouter } from "next/navigation"
import { PriorityBadge } from "@/lib/ticket-badges"

const stepDefinitions = [
  { key: "open", label: TICKET_STATUS_LABELS.open, icon: FolderOpen },
  { key: "pending", label: TICKET_STATUS_LABELS.pending, icon: Hourglass },
  { key: "in_progress", label: TICKET_STATUS_LABELS.in_progress, icon: Settings },
  { key: "resolved", label: TICKET_STATUS_LABELS.resolved, icon: Check },
  { key: "awaiting_validation", label: TICKET_TRACKING_STATUS_LABELS.awaiting_validation, icon: Hourglass },
  { key: "validated", label: TICKET_TRACKING_STATUS_LABELS.validated, icon: Flag },
] as const

export function TicketStatusTracking({ ticketId, status, confirmed, priority, editable = false }: {
  ticketId: string
  priority?: "low" | "medium" | "high" | "urgent"
  status: string
  confirmed: boolean
  editable?: boolean
}) {
  const [events, setEvents] = useState<StatusHistoryEvent[]>([])
  const [latest, setLatest] = useState<{ status: string; confirmed: boolean } | null>(null)
  const [createdAt, setCreatedAt] = useState<string | null>(null)
  const [creatorName, setCreatorName] = useState<string | null>(null)
  const [openParticipantCount, setOpenParticipantCount] = useState(0)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [tip, setTip] = useState<{ key: string; x: number; y: number } | null>(null)
  const [updatingKey, setUpdatingKey] = useState<string | null>(null)
  const [flashKey, setFlashKey] = useState<string | null>(null)
  const refreshRef = useRef<((initial: boolean) => Promise<void>) | null>(null)
  const router = useRouter()

  useEffect(() => {
    if (!tip) return
    const hide = () => setTip(null)
    window.addEventListener("scroll", hide, true)
    window.addEventListener("resize", hide)
    return () => {
      window.removeEventListener("scroll", hide, true)
      window.removeEventListener("resize", hide)
    }
  }, [tip])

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
          setCreatedAt(result.createdAt)
          setCreatorName(result.creatorName)
          setOpenParticipantCount(result.openParticipantCount)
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
    refreshRef.current = refresh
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
  const isConfirmed = confirmed || (latest?.confirmed ?? false)
  const current = getTicketTrackingStatus(currentStatus, isConfirmed)
  const visibleStepKeys = getTicketTrackingStatusFlow(currentStatus, isConfirmed)
  const steps = stepDefinitions.filter((step) =>
    visibleStepKeys.includes(step.key),
  )
  const currentIndex = steps.findIndex((step) => step.key === current)
  const formatDate = (value: string) =>
    new Intl.DateTimeFormat("fr-FR", { dateStyle: "short", timeZone: "UTC" }).format(new Date(value))
  const formatTime = (value: string) =>
    new Intl.DateTimeFormat("fr-FR", { timeStyle: "short", timeZone: "UTC" }).format(new Date(value))
  const getStepInfo = (key: string) => {
    const stepEvents = events.filter((event) => {
      const stage = event.status === "closed" || event.status === "validated"
        ? "validated"
        : normalizeTicketStatus(event.status)
      return stage === key || (key === "awaiting_validation" && stage === "resolved")
    })
    if (key === "open") {
      return {
        activatedAt: createdAt,
        actor: creatorName ?? "Auteur inconnu",
        participants: openParticipantCount && creatorName ? [creatorName] : [],
      }
    }
    return {
      activatedAt: stepEvents[0]?.changedAt ?? null,
      actor: stepEvents[0]?.actor ?? "",
      participants: [...new Set(stepEvents.flatMap((event) => event.participantNames))],
    }
  }
  const showTip = (key: string, element: HTMLElement) => {
    const rect = element.getBoundingClientRect()
    const x = Math.min(Math.max(rect.left + rect.width / 2, 140), window.innerWidth - 140)
    setTip({ key, x, y: rect.bottom + 8 })
  }

  const selectStep = async (key: string) => {
    if (updatingKey || steps.findIndex((step) => step.key === key) === currentIndex) return
    setUpdatingKey(key)
    setTip(null)
    try {
      const result = await setTicketStatusFromStep(ticketId, key)
      if (!result.success) {
        toast.error(result.error || "Échec de la mise à jour du statut.")
        return
      }
      toast.success(
        `Statut mis à jour : ${steps.find((step) => step.key === key)?.label}.${result.notificationError ? "" : " Email envoyé au demandeur."}`,
      )
      if (result.notificationError) toast.error(`Notification email non envoyée : ${result.notificationError}`)
      setFlashKey(key)
      setTimeout(() => setFlashKey(null), 900)
      await refreshRef.current?.(false)
      router.refresh()
    } catch (failure) {
      console.error("Error updating ticket status from tracking bar:", failure)
      toast.error("Échec de la mise à jour du statut. Veuillez réessayer.")
    } finally {
      setUpdatingKey(null)
    }
  }

  return (
    <section className="space-y-5 p-4 sm:p-6">
      <div className="rounded-2xl border border-slate-200 bg-slate-50/80 p-4 sm:p-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h3 className="text-sm font-bold text-slate-900">Étapes du traitement</h3>
            <p className="mt-1 text-xs text-slate-500">Dates en UTC · participants ayant effectué une action par étape</p>
          </div>
          {priority && <PriorityBadge priority={priority} className="h-7 rounded-md px-2.5" />}
        </div>

        <div className="-mx-1 mt-6 overflow-x-auto px-1 pb-2">
        <ol className="flex min-w-[760px] items-start" aria-label="Étapes du ticket">
          <AnimatePresence initial={false} mode="popLayout">
          {steps.map((step, index) => {
            const complete = currentIndex >= 0 && index < currentIndex
            const active = index === currentIndex
            const colored = complete || active
            const accent = TICKET_STATUS_STYLES[step.key as keyof typeof TICKET_STATUS_STYLES].color
            const participantCount = getStepInfo(step.key).participants.length
            const Icon = step.icon
            const nextAccent = steps[index + 1]
              ? TICKET_STATUS_STYLES[steps[index + 1].key as keyof typeof TICKET_STATUS_STYLES].color
              : accent
            const clickable = editable
              && step.key !== "pending"
              && step.key !== "awaiting_validation"
              && step.key !== "validated"
              && canAdminSetTicketStatus(currentStatus, getTicketStatusForStep(step.key) ?? "", "admin")
            return (
              <motion.li
                key={step.key}
                layout
                initial={false}
                animate={{ opacity: 1, scale: 1 }}
                exit={{ opacity: 0, scale: 0.88 }}
                transition={{
                  layout: { duration: 0.4, ease: "easeInOut" },
                  opacity: { duration: 0.2 },
                  scale: { duration: 0.3 },
                }}
                aria-current={active ? "step" : undefined}
                tabIndex={0}
                onMouseEnter={(event) => showTip(step.key, event.currentTarget)}
                onMouseLeave={() => setTip(null)}
                onFocus={(event) => showTip(step.key, event.currentTarget)}
                onBlur={() => setTip(null)}
                onClick={(event) => {
                  if (clickable) {
                    void selectStep(step.key)
                  } else if (tip?.key === step.key) setTip(null)
                  else showTip(step.key, event.currentTarget)
                }}
                onKeyDown={(event) => {
                  if (clickable && (event.key === "Enter" || event.key === " ")) {
                    event.preventDefault()
                    void selectStep(step.key)
                  }
                }}
                role={clickable ? "button" : undefined}
                aria-busy={updatingKey === step.key || undefined}
                aria-disabled={clickable && updatingKey !== null ? true : undefined}
                className={`relative flex min-w-0 flex-1 cursor-pointer flex-col items-center rounded-xl text-center outline-none transition-colors duration-300 focus-visible:ring-2 focus-visible:ring-blue-300 ${clickable ? "hover:bg-white/70" : ""} ${updatingKey && updatingKey !== step.key ? "opacity-70" : ""}`}
              >
                {index < steps.length - 1 && (
                  <>
                    <span
                      className="absolute left-[calc(50%+1.75rem)] right-[calc(-50%+1.75rem)] top-7 h-0.5 transition-opacity duration-500"
                      style={{
                        backgroundImage: `linear-gradient(to right, ${accent}, ${nextAccent})`,
                        opacity: complete ? 0.9 : active ? 0.55 : 0.2,
                      }}
                      aria-hidden="true"
                    />
                    <ArrowRight
                      className="absolute left-1/2 top-[1.125rem] z-10 size-4 -translate-x-1/2 text-slate-500"
                      aria-hidden="true"
                    />
                  </>
                )}
                <span
                  style={colored ? { backgroundColor: accent, borderColor: accent } : undefined}
                  className={`relative z-20 grid size-14 shrink-0 place-items-center rounded-full border-2 transition-all duration-500 ease-out ${colored ? "text-white" : "border-slate-200 bg-white text-slate-400"} ${editable && !colored ? "hover:border-slate-300 hover:text-slate-600" : ""} ${active ? "scale-105 shadow-md ring-4 ring-blue-100" : ""}`}>
                  {flashKey === step.key && (
                    <span
                      style={{ backgroundColor: accent }}
                      className="absolute inset-0 -z-10 animate-ping rounded-full opacity-40"
                      aria-hidden="true"
                    />
                  )}
                  {updatingKey === step.key ? (
                    <Loader2 className="size-5 animate-spin" aria-hidden="true" />
                  ) : (
                    <Icon className="size-5" aria-hidden="true" />
                  )}
                </span>
                <span className="mt-3 min-w-0 px-2">
                  <span style={colored ? { color: accent } : undefined} className={`block text-xs leading-snug sm:text-sm ${colored ? "font-bold" : "font-medium text-slate-500"}`}>
                    {step.label}
                  </span>
                  <span className="mt-1 block text-xs font-medium text-slate-500" aria-label={`${participantCount} participant(s) ayant effectué une action`}>
                    ({participantCount})
                  </span>
                  <span style={colored ? { color: accent } : undefined} className={`mt-1 block text-[11px] ${colored ? "font-semibold" : "text-slate-400"}`}>
                    {active ? "Étape actuelle" : complete ? "Terminée" : "À venir"}
                  </span>
                </span>
              </motion.li>
            )
          })}
          </AnimatePresence>
        </ol>
        </div>
      </div>

      {loading && <p className="flex items-center gap-2 text-sm text-slate-500"><Loader2 className="size-4 animate-spin" /> Chargement...</p>}
      {error && <p role="alert" className="rounded-xl border border-rose-200 bg-rose-50 p-3 text-sm text-rose-700">{error}</p>}
      {tip && (() => {
        const step = steps.find((item) => item.key === tip.key)
        const info = step ? getStepInfo(step.key) : null
        if (!step || !info) return null
        const accent = TICKET_STATUS_STYLES[step.key as keyof typeof TICKET_STATUS_STYLES].color
        return (
          <div
            role="tooltip"
            style={{ left: tip.x, top: tip.y, borderTopColor: accent }}
            className="pointer-events-none fixed z-50 w-64 -translate-x-1/2 rounded-xl border border-t-4 border-slate-200 bg-white p-3 text-left text-xs shadow-xl"
          >
            <p className="font-bold text-slate-900">Statut : {step.label}</p>
            {info.activatedAt ? (
              <div className="mt-2 space-y-1 text-slate-600">
                <div className="flex items-center gap-1.5"><CalendarDays className="size-3.5 shrink-0" aria-hidden="true" /> Date : {formatDate(info.activatedAt)}</div>
                <div className="flex items-center gap-1.5"><Clock3 className="size-3.5 shrink-0" aria-hidden="true" /> Heure : {formatTime(info.activatedAt)} UTC</div>
                <div className="flex items-center gap-1.5"><UserRound className="size-3.5 shrink-0" aria-hidden="true" /> Activ� par : {info.actor}</div>
                <div className="flex items-start gap-1.5"><Users className="mt-0.5 size-3.5 shrink-0" aria-hidden="true" /> <span>Participants : {info.participants.length ? info.participants.join(", ") : "Aucun"}</span></div>
              </div>
            ) : (
              <p className="mt-2 text-slate-500">Pas encore activ�e</p>
            )}
          </div>
        )
      })()}
    </section>
  )
}
