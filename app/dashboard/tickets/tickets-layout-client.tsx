"use client"

import React, { createContext, useContext, useState } from 'react'
import { AppSidebar } from "@/components/app-sidebar"
import { TicketsSidebar } from "@/components/tickets-sidebar"
import {
  Breadcrumb,
  BreadcrumbItem,
  BreadcrumbLink,
  BreadcrumbList,
  BreadcrumbPage,
  BreadcrumbSeparator,
} from "@/components/ui/breadcrumb"
import { Separator } from "@/components/ui/separator"
import {
  SidebarInset,
  SidebarProvider,
  SidebarTrigger,
} from "@/components/ui/sidebar"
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

// Provider component with custom layout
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
      <SidebarProvider
        style={
          {
            "--sidebar-width": "400px",
          } as React.CSSProperties
        }
      >
        <div className="flex">
          {/* Main navigation sidebar */}
          <AppSidebar />
          
          {/* Tickets sidebar - conditionally rendered */}
          {isTicketsListVisible && <TicketsSidebar />}
        </div>
        
        <SidebarInset>
          <header className="sticky top-0 z-10 flex h-16 shrink-0 items-center justify-start gap-2 border-b bg-white px-4">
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
          </header>
          <div className="flex flex-1 flex-col gap-4 p-4 container mx-auto">
            {children}
          </div>
        </SidebarInset>
      </SidebarProvider>
    </TicketsContext.Provider>
  )
}