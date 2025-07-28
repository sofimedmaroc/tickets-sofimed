"use client"

import * as React from "react"
import { AlertCircle, CheckCircle, Clock, Command, Plus, Settings, Users } from "lucide-react"

import { NavUser } from "@/components/nav-user"
import { Label } from "@/components/ui/label"
import {
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarGroup,
  SidebarGroupContent,
  SidebarHeader,
  SidebarInput,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  useSidebar,
} from "@/components/ui/sidebar"
import { Switch } from "@/components/ui/switch"

// Sample ticket data
const data = {
  user: {
    name: "shadcn",
    email: "m@example.com",
    avatar: "/avatars/shadcn.jpg",
  },
  navMain: [
    {
      title: "All Tickets",
      url: "#",
      icon: Clock,
      isActive: true,
    },
    {
      title: "Open",
      url: "#",
      icon: AlertCircle,
      isActive: false,
    },
    {
      title: "In Progress",
      url: "#",
      icon: Settings,
      isActive: false,
    },
    {
      title: "Resolved",
      url: "#",
      icon: CheckCircle,
      isActive: false,
    },
    {
      title: "My Tickets",
      url: "#",
      icon: Users,
      isActive: false,
    },
  ],
  tickets: [
    {
      id: "TK-001",
      title: "Login page not loading",
      reporter: "John Smith",
      priority: "High",
      status: "Open",
      date: "2 hours ago",
      description: "Users are unable to access the login page. Getting a 500 error when trying to authenticate.",
    },
    {
      id: "TK-002", 
      title: "Dashboard performance issues",
      reporter: "Sarah Wilson",
      priority: "Medium",
      status: "In Progress",
      date: "1 day ago",
      description: "Dashboard takes too long to load, especially the analytics section. Need to optimize queries.",
    },
    {
      id: "TK-003",
      title: "Email notifications not working",
      reporter: "Mike Johnson",
      priority: "Low",
      status: "Open",
      date: "2 days ago",
      description: "Users not receiving email notifications for ticket updates and status changes.",
    },
    {
      id: "TK-004",
      title: "Mobile app crashes on startup",
      reporter: "Lisa Brown",
      priority: "Critical",
      status: "Open", 
      date: "3 hours ago",
      description: "Mobile application crashes immediately after opening. Affects both iOS and Android versions.",
    },
    {
      id: "TK-005",
      title: "Integration with payment gateway",
      reporter: "David Lee",
      priority: "Medium",
      status: "Resolved",
      date: "1 week ago",
      description: "Need to integrate new payment gateway for processing customer transactions.",
    },
    {
      id: "TK-006",
      title: "User profile update failing",
      reporter: "Emma Davis",
      priority: "Medium",
      status: "In Progress",
      date: "5 hours ago",
      description: "Users cannot update their profile information. Form validation errors appearing.",
    },
  ],
}

function getPriorityColor(priority: string) {
  switch (priority.toLowerCase()) {
    case 'critical':
      return 'text-red-600'
    case 'high':
      return 'text-orange-600'
    case 'medium':
      return 'text-yellow-600'
    case 'low':
      return 'text-green-600'
    default:
      return 'text-gray-600'
  }
}

function getStatusColor(status: string) {
  switch (status.toLowerCase()) {
    case 'open':
      return 'text-blue-600'
    case 'in progress':
      return 'text-purple-600'
    case 'resolved':
      return 'text-green-600'
    default:
      return 'text-gray-600'
  }
}

export function TicketSidebar({ ...props }: React.ComponentProps<typeof Sidebar>) {
  const [activeItem, setActiveItem] = React.useState(data.navMain[0])
  const [tickets, setTickets] = React.useState(data.tickets)
  const { setOpen } = useSidebar()

  return (
    <Sidebar
      collapsible="icon"
      className="overflow-hidden *:data-[sidebar=sidebar]:flex-row"
      {...props}
    >
      {/* First sidebar - navigation icons */}
      <Sidebar
        collapsible="none"
        className="w-[calc(var(--sidebar-width-icon)+1px)]! border-r"
      >
        <SidebarHeader>
          <SidebarMenu>
            <SidebarMenuItem>
              <SidebarMenuButton size="lg" asChild className="md:h-8 md:p-0">
                <a href="#">
                  <div className="bg-sidebar-primary text-sidebar-primary-foreground flex aspect-square size-8 items-center justify-center rounded-lg">
                    <Command className="size-4" />
                  </div>
                  <div className="grid flex-1 text-left text-sm leading-tight">
                    <span className="truncate font-medium">Ticket System</span>
                    <span className="truncate text-xs">Internal</span>
                  </div>
                </a>
              </SidebarMenuButton>
            </SidebarMenuItem>
          </SidebarMenu>
        </SidebarHeader>
        <SidebarContent>
          <SidebarGroup>
            <SidebarGroupContent className="px-1.5 md:px-0">
              <SidebarMenu>
                {data.navMain.map((item) => (
                  <SidebarMenuItem key={item.title}>
                    <SidebarMenuButton
                      tooltip={{
                        children: item.title,
                        hidden: false,
                      }}
                      onClick={() => {
                        setActiveItem(item)
                        // Filter tickets based on the selected category
                        let filteredTickets = data.tickets
                        if (item.title === "Open") {
                          filteredTickets = data.tickets.filter(t => t.status === "Open")
                        } else if (item.title === "In Progress") {
                          filteredTickets = data.tickets.filter(t => t.status === "In Progress")
                        } else if (item.title === "Resolved") {
                          filteredTickets = data.tickets.filter(t => t.status === "Resolved")
                        }
                        setTickets(filteredTickets)
                        setOpen(true)
                      }}
                      isActive={activeItem?.title === item.title}
                      className="px-2.5 md:px-2"
                    >
                      <item.icon />
                      <span>{item.title}</span>
                    </SidebarMenuButton>
                  </SidebarMenuItem>
                ))}
              </SidebarMenu>
            </SidebarGroupContent>
          </SidebarGroup>
        </SidebarContent>
        <SidebarFooter>
          <NavUser user={data.user} />
        </SidebarFooter>
      </Sidebar>

      {/* Second sidebar - ticket list */}

    </Sidebar>
  )
} 