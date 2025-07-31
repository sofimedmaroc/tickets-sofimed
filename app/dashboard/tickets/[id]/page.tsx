import React from 'react'
import TicketDetail from '@/components/ticket-detail'

interface TicketPageProps {
  params: {
    id: string
  }
}

export default function TicketPage({ params }: TicketPageProps) {
  // In a real app, you would fetch the ticket data based on params.id
  // For now, we'll use the mock data from the TicketDetail component
  
  return (
    <div className="h-full">
      <TicketDetail />
    </div>
  )
}