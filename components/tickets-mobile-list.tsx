"use client"

import Link from "next/link"
import { MessageCircle } from "lucide-react"
import { TicketBadges, priorityConfig, statusConfig } from "@/lib/ticket-badges"
import type { Ticket } from "@/app/dashboard/tickets/tickets-layout-client"

export function TicketsMobileList({ tickets }: { tickets: Ticket[] }) {
  if (tickets.length === 0) {
    return (
      <div className="p-6 text-center text-sm text-muted-foreground">
        <MessageCircle className="mx-auto mb-2 size-8" aria-hidden="true" />
        Aucun ticket pour le moment
      </div>
    )
  }

  return (
    <ul className="divide-y rounded-xl border bg-card">
      {tickets.map((ticket) => (
        <li key={ticket.id}>
          <Link
            href={`/dashboard/tickets/${ticket.id}`}
            className="flex min-w-0 flex-col gap-2 px-4 py-3 text-sm transition-colors hover:bg-accent"
          >
            <div className="flex min-w-0 items-center justify-between gap-2">
              <span className="min-w-0 truncate font-medium">{ticket.creator_name || "Inconnu"}</span>
              <span className="shrink-0 font-mono text-xs text-muted-foreground">{ticket.ticket_number}</span>
            </div>
            <span className="line-clamp-2 font-medium leading-snug">{ticket.title}</span>
            <div className="flex flex-wrap items-center justify-between gap-x-2 gap-y-1">
              <div className="flex flex-wrap items-center gap-2">
                {Object.hasOwn(statusConfig, ticket.status) && Object.hasOwn(priorityConfig, ticket.priority) && (
                  <TicketBadges
                    status={ticket.status as keyof typeof statusConfig}
                    priority={ticket.priority as keyof typeof priorityConfig}
                    showIcons={true}
                    resolutionConfirmed={ticket.resolution_confirmed}
                    className="gap-2"
                  />
                )}
              </div>
              <span className="text-xs text-muted-foreground">
                {ticket.created_at ? new Date(ticket.created_at).toLocaleDateString() : ""}
              </span>
            </div>
          </Link>
        </li>
      ))}
    </ul>
  )
}
