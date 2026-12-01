"use client"

import React, { createContext, useContext, useState } from 'react'
import { AppSidebar } from "@/components/app-sidebar"
import { TicketsSidebar } from "@/components/tickets-sidebar"
import { Button } from "@/components/ui/button"
import { ChevronLeft, ChevronRight } from "lucide-react"

// Define the ticket type
export interface Ticket {
  id: string
  ticket_number: string
  title: string
  status: string
  resolution_confirmed?: boolean
  priority: string
  department: string
  subsidiary: string
  created_by: string
  assigned_to?: string
  last_message_at?: string
  creator_name?: string
  creator_avatar?: string
  last_message_preview?: string
  unread_count?: number
  created_at: string
}

// Create context for tickets
const TicketsContext = createContext<{
  tickets: Ticket[]
}>({
  tickets: []
})

// Hook to use tickets context
export const useTickets = () => {
  const context = useContext(TicketsContext)
  if (context === undefined) {
    throw new Error('useTickets must be used within a TicketsProvider')
  }
  return context
}

// Provider component with custom layout - COMPLETE RESTRUCTURE
export function TicketsLayoutClient({ 
  tickets, 
  children 
}: { 
  tickets: Ticket[]
  children: React.ReactNode 
}) {
  const [isTicketsListVisible, setIsTicketsListVisible] = useState(true)
  
  console.log("🎪 TicketsLayoutClient - tickets received:", tickets?.length || 0)

  return (
    <TicketsContext.Provider value={{ tickets }}>
      {/* Full height container - main flex row */}
      <div className="h-dvh overflow-hidden flex">
        {/* 1. Main Navigation Sidebar - Fixed width, shrink-0 */}
        <AppSidebar />
        
        {/* 2. Tickets List Sidebar - Fixed width 340px, shrink-0, toggleable */}
        {isTicketsListVisible && (
          <div className="w-[340px] shrink-0 border-r border-border bg-sidebar overflow-hidden flex flex-col">
            <TicketsSidebar />
          </div>
        )}
        
        {/* 3. Right Zone - Main content area, flex-1, flex-col layout */}
        <div className="flex-1 min-w-0 overflow-hidden flex flex-col">
          {/* Top bar with toggle button */}
          <div className="h-16 shrink-0 flex items-center justify-start gap-2 border-b border-border bg-white px-4">
            <Button
              variant="ghost"
              size="sm"
              onClick={() => setIsTicketsListVisible(!isTicketsListVisible)}
              className="h-8 w-8 p-0"
              aria-label={isTicketsListVisible ? "Masquer la liste des tickets" : "Afficher la liste des tickets"}
              title={isTicketsListVisible ? "Masquer la liste des tickets" : "Afficher la liste des tickets"}
            >
              {isTicketsListVisible ? (
                <ChevronLeft className="h-4 w-4" />
              ) : (
                <ChevronRight className="h-4 w-4" />
              )}
            </Button>
          </div>

          {/* Main content - flex-1 to take remaining space */}
          <div className="flex-1 min-h-0 overflow-hidden">
            {children}
          </div>
        </div>
      </div>
    </TicketsContext.Provider>
  )
}