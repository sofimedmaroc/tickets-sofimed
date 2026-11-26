"use client"

import * as React from "react"
import { MessageCircle } from "lucide-react"
import Link from "next/link"
import { Badge } from "@/components/ui/badge"
import { Avatar, AvatarFallback } from "@/components/ui/avatar"
import { Label } from "@/components/ui/label"
import {
  Sidebar,
  SidebarContent,
  SidebarGroup,
  SidebarGroupContent,
  SidebarHeader,
  SidebarInput,
} from "@/components/ui/sidebar"
import { Switch } from "@/components/ui/switch"
import { useTickets } from '@/app/dashboard/tickets/tickets-layout-client'

export function TicketsSidebar() {
  const { tickets } = useTickets()

  console.log("🎫 TicketsSidebar - tickets:", tickets?.length || 0)

  return (
    <Sidebar collapsible="none" className="hidden flex-1 md:flex">
      <SidebarHeader className="gap-3.5 border-b p-4">
        <div className="flex w-full items-center justify-between">
          <div className="text-foreground text-base font-medium">
            Tickets
          </div>
          <Label className="flex items-center gap-2 text-sm">
            <span>Non lus</span>
            <Switch className="shadow-none" />
          </Label>
        </div>
        <SidebarInput placeholder="Rechercher des tickets..." />
      </SidebarHeader>
      <SidebarContent>
        <SidebarGroup className="px-0">
          <SidebarGroupContent>
            {tickets.length > 0 ? (
              tickets.map((ticket) => {
                const unreadCount = ticket.unread_count ?? 0

                return (
                <Link
                  href={`/dashboard/tickets/${ticket.id}`}
                  key={ticket.id}
                  className="hover:bg-sidebar-accent hover:text-sidebar-accent-foreground flex flex-col items-start gap-2 border-b p-4 text-sm leading-tight last:border-b-0"
                >
                  <div className="flex w-full items-center gap-2">
                    <div className="flex items-center gap-2 flex-1 min-w-0">
                      <Avatar className="w-6 h-6">
                        <AvatarFallback className="text-xs bg-blue-100 text-blue-600">
                          {ticket.creator_name?.charAt(0) || 'U'}
                        </AvatarFallback>
                      </Avatar>
                      <span className="truncate">{ticket.creator_name || 'Inconnu'}</span>
                    </div>
                    <span className="ml-auto text-xs text-gray-500">
                      {ticket.ticket_number}
                    </span>
                  </div>
                  
                  <div className="w-full">
                    <div className="flex items-center gap-2 mb-1">
                      <span className="font-medium truncate">{ticket.title}</span>
                      {unreadCount > 0 && (
                        <Badge variant="secondary" className="text-xs h-4 px-1">
                          {unreadCount}
                        </Badge>
                      )}
                    </div>
                    
                    <div className="flex items-center gap-2 text-xs text-gray-500">
                      <Badge variant="outline" className="text-xs h-4 px-1">
                        {ticket.status}
                      </Badge>
                      <Badge variant="outline" className="text-xs h-4 px-1">
                        {ticket.priority}
                      </Badge>
                      {ticket.last_message_preview && (
                        <span className="flex-1 truncate">
                          {ticket.last_message_preview}
                        </span>
                      )}
                    </div>
                  </div>
                </Link>
                )
              })
            ) : (
              <div className="p-4 text-center text-sm text-gray-500">
                <div className="space-y-2">
                  <MessageCircle className="w-8 h-8 mx-auto text-gray-400" />
                  <p>Aucun ticket pour le moment</p>
                  <p className="text-xs">Créez votre premier ticket pour commencer</p>
                </div>
              </div>
            )}
          </SidebarGroupContent>
        </SidebarGroup>
      </SidebarContent>
    </Sidebar>
  )
}