import React from 'react'
import { Metadata } from 'next'
import { TicketCreateDialog } from '@/components/ticket-create-dialog'
import { getCategories, getTickets } from '@/app/dashboard/tickets/_actions'
import { getCurrentUserProfile } from '@/app/dashboard/_actions'
import { redirect } from 'next/navigation'
import MyTickets from './my-tickets'
import type { Ticket } from '@/types/database'
import { getConfirmedTicketIds } from '@/lib/ticket-confirmations'

export const metadata: Metadata = {
  title: 'Tickets',
  description: 'Système de support et gestion des tickets'
}

export default async function TicketsPage({
  searchParams,
}: {
  searchParams: Promise<{ create?: string }>
}) {
  const profile = await getCurrentUserProfile()
  if (!profile) redirect('/auth/login')

  const Categories = await getCategories()
  const { create } = await searchParams

  if (profile.role !== 'admin' && profile.role !== 'manager') {
    const tickets: Ticket[] = await getTickets()
    const confirmedIds = await getConfirmedTicketIds(
      tickets.filter((ticket) => ticket.status === 'resolved' || ticket.status === 'closed')
        .map((ticket) => ticket.id),
    )
    return (
      <MyTickets
        tickets={tickets.map((ticket) => ({
          ...ticket,
          resolution_confirmed: confirmedIds.has(ticket.id),
        }))}
        categories={Categories || []}
        defaultOpen={create === '1'}
      />
    )
  }

  return (
    <div className="flex-1 flex items-center justify-center">
      <div className="text-center space-y-6 max-w-md">
        {/* Logo/Icon */}
        <div className="mx-auto w-24 h-24 bg-blue-100 rounded-full flex items-center justify-center">
          <svg
            className="w-12 h-12 text-blue-600"
            fill="none"
            stroke="currentColor"
            viewBox="0 0 24 24"
            xmlns="http://www.w3.org/2000/svg"
          >
            <path
              strokeLinecap="round"
              strokeLinejoin="round"
              strokeWidth={1.5}
              d="M8 12h.01M12 12h.01M16 12h.01M21 12c0 4.418-4.03 8-9 8a9.863 9.863 0 01-4.255-.949L3 20l1.395-3.72C3.512 15.042 3 13.574 3 12c0-4.418 4.03-8 9-8s9 3.582 9 8z"
            />
          </svg>
        </div>

        {/* Content */}
        <div className="space-y-3">
          <h1 className="text-2xl font-semibold text-gray-900">
            Bienvenue au Support
          </h1>
          <p className="text-gray-500 leading-relaxed">
            Obtenez de l&apos;aide de notre équipe de support. Créez un nouveau ticket pour signaler des problèmes, demander des fonctionnalités ou poser des questions.
          </p>
        </div>

        {/* Call to Action */}
        <div className="space-y-4">
          <TicketCreateDialog
            categories={Categories || []}
            smicIcon={false}
            defaultOpen={create === "1"}
          />
          <p className="text-xs text-gray-400">
            Vos tickets apparaîtront dans la barre latérale une fois créés
          </p>
        </div>
      </div>
    </div>
  )
}
