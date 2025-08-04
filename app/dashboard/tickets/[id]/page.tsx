import React from 'react'
import TicketDetail from '@/components/ticket-detail'
import { getTicketWithMessages } from '@/app/dashboard/tickets/_actions'
import { notFound } from 'next/navigation'

interface TicketPageProps {
  params: {
    id: string
  }
}

export default async function TicketPage({ params }: TicketPageProps) {
  const { id } = await params
  
  // Fetch the ticket with its messages
  const ticketData = await getTicketWithMessages(id)
  
  if (!ticketData) {
    notFound()
  }

  return (
    <div className="">
      <TicketDetail ticketId={id} ticketData={ticketData} />
    </div>
  )
}