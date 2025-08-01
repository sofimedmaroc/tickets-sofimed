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
  {/* 
    WAHT THE DATA SHOULD BE LIKE 

    const data = {
      id: "1",
      title: "Help needed for payment failure",
      description: "I'm having trouble with my payment. It's not going through.",
      createdAt: "2021-01-01",
      updatedAt: "2021-01-01",
      status: "open",
    }  
  */}
  const data = null  
  return (
    <div className="">
      <TicketDetail data={data} />
    </div>
  )
}