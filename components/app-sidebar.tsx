"use client"

import * as React from "react"
import {
  ArchiveX,
  Command,
  File,
  Inbox,
  Send,
  Trash2,
  Users,
  MessageCircle,
  Clock,
  Paperclip,
  Package,
  Building2,
  Factory,
  Briefcase,
  Home,
  Globe,
  Building,
  Store,
  Warehouse,
  Truck,
  Car,
  Wrench,
  Settings,
  Shield,
  Heart,
  Zap,
  Target,
  Star,
  User,
  Mail,
  UserCircle,
  Calendar,
  LayoutDashboard,
  TicketIcon,
  X,
  FileWarning,
  UserRound,
} from "lucide-react"
import Link from "next/link"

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
import { usePathname } from "next/navigation"
import { Badge } from "@/components/ui/badge"
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar"
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip"
import { Ticket } from "@/app/dashboard/tickets/tickets-layout-client"
import {
  TicketBadges,
  priorityConfig,
  statusConfig,
} from "@/lib/ticket-badges"
import Image from "next/image"
import { TicketCreateDialog } from "./ticket-create-dialog"
import { getCategories } from "@/app/dashboard/tickets/_actions"
// import { getUserDisplayName, getUserInitials } from "@/app/dashboard/_actions"

// Helper function to get appropriate icon based on name
const getIconForName = (name: string) => {
  const lowerName = name.toLowerCase()

  // Department icons
  if (lowerName.includes('it') || lowerName.includes('tech') || lowerName.includes('technology')) return Settings
  if (lowerName.includes('hr') || lowerName.includes('human') || lowerName.includes('resources')) return Users
  if (lowerName.includes('finance') || lowerName.includes('accounting') || lowerName.includes('account')) return Briefcase
  if (lowerName.includes('marketing') || lowerName.includes('sales')) return Target
  if (lowerName.includes('operations') || lowerName.includes('ops')) return Wrench
  if (lowerName.includes('legal') || lowerName.includes('compliance')) return Shield
  if (lowerName.includes('health') || lowerName.includes('medical')) return Heart
  if (lowerName.includes('energy') || lowerName.includes('power')) return Zap
  if (lowerName.includes('admin') || lowerName.includes('management')) return Building2
  if (lowerName.includes('support') || lowerName.includes('help')) return MessageCircle
  if (lowerName.includes('research') || lowerName.includes('development') || lowerName.includes('r&d')) return Star
  if (lowerName.includes('logistics') || lowerName.includes('supply')) return Truck
  if (lowerName.includes('warehouse') || lowerName.includes('inventory')) return Warehouse
  if (lowerName.includes('retail') || lowerName.includes('store')) return Store
  if (lowerName.includes('manufacturing') || lowerName.includes('production')) return Factory
  if (lowerName.includes('transport') || lowerName.includes('delivery')) return Car
  if (lowerName.includes('general') || lowerName.includes('main')) return Building

  // Subsidiary icons
  if (lowerName.includes('sofimed')) return Heart // Medical/healthcare
  if (lowerName.includes('jensen')) return Wrench // Engineering/operations
  if (lowerName.includes('petronaco')) return Zap // Energy/power
  if (lowerName.includes('sonepam')) return Globe // International/global
  if (lowerName.includes('said')) return Star // Premium/star company
  if (lowerName.includes('fz')) return Factory // Factory/industrial
  if (lowerName.includes('pompes')) return Truck // Pumps/industrial equipment

  // Default icons
  return Building2
}

// Navigation data with role-based access
const getNavigationData = (userRole: string = 'user') => {
  const allNavItems = [
    {
      title: "Tableau de bord",
      url: "/dashboard",
      icon: LayoutDashboard,
      isActive: true,
      roles: ['admin', 'manager'] // Admin and manager can see dashboard
    },
    {
      title: "Tickets",
      url: "/dashboard/tickets",
      icon: TicketIcon, // More specific to ticket system
      isActive: false,
      roles: ['admin', 'agent', 'user', 'manager'] // All roles can see tickets
    },
    {
      title: "Stock",
      url: "/dashboard/stock",
      icon: Package, // Good for inventory/stock management
      isActive: false,
      roles: ['admin', 'manager'] // Admin and manager can see stock
    },
    {
      title: "Utilisateurs",
      url: "/dashboard/users",
      icon: Users,
      isActive: false,
      roles: ['admin']
    },
    {
      title: "DÃ©partements",
      url: "/dashboard/departments",
      icon: Building2,
      isActive: false,
      roles: ['admin']
    },
    {
      title: "Filiales",
      url: "/dashboard/subsidiaries",
      icon: Building,
      isActive: false,
      roles: ['admin']
    },
    {
      title: "Rapports",
      url: "/dashboard/stock/assignments/reports",
      icon: FileWarning,
      isActive: false,
      roles: ['admin', 'manager']
    },
    {
      title: "ParamÃ¨tres",
      url: "/dashboard/profile",
      icon: UserRound,
      isActive: false,
      roles: ['admin']
    },
  ]

  // Filter navigation items based on user role
  return allNavItems.filter(item => item.roles.includes(userRole))
}

function isTicketStatus(value: string): value is keyof typeof statusConfig {
  return Object.prototype.hasOwnProperty.call(statusConfig, value)
}

function isTicketPriority(value: string): value is keyof typeof priorityConfig {
  return Object.prototype.hasOwnProperty.call(priorityConfig, value)
}

// This is sample data
const data = {
  user: {
    name: "shadcn",
    email: "m@example.com",
    avatar: null,
  },
  mails: [
    {
      name: "William Smith",
      email: "williamsmith@example.com",
      subject: "Meeting Tomorrow",
      date: "09:34 AM",
      teaser:
        "Hi team, just a reminder about our meeting tomorrow at 10 AM.\nPlease come prepared with your project updates.",
    },
    {
      name: "Alice Smith",
      email: "alicesmith@example.com",
      subject: "Re: Project Update",
      date: "Yesterday",
      teaser:
        "Thanks for the update. The progress looks great so far.\nLet's schedule a call to discuss the next steps.",
    },
    {
      name: "Bob Johnson",
      email: "bobjohnson@example.com",
      subject: "Weekend Plans",
      date: "2 days ago",
      teaser:
        "Hey everyone! I'm thinking of organizing a team outing this weekend.\nWould you be interested in a hiking trip or a beach day?",
    },
    {
      name: "Emily Davis",
      email: "emilydavis@example.com",
      subject: "Re: Question about Budget",
      date: "2 days ago",
      teaser:
        "I've reviewed the budget numbers you sent over.\nCan we set up a quick call to discuss some potential adjustments?",
    },
    {
      name: "Michael Wilson",
      email: "michaelwilson@example.com",
      subject: "Important Announcement",
      date: "1 week ago",
      teaser:
        "Please join us for an all-hands meeting this Friday at 3 PM.\nWe have some exciting news to share about the company's future.",
    },
    {
      name: "Sarah Brown",
      email: "sarahbrown@example.com",
      subject: "Re: Feedback on Proposal",
      date: "1 week ago",
      teaser:
        "Thank you for sending over the proposal. I've reviewed it and have some thoughts.\nCould we schedule a meeting to discuss my feedback in detail?",
    },
    {
      name: "David Lee",
      email: "davidlee@example.com",
      subject: "New Project Idea",
      date: "1 week ago",
      teaser:
        "I've been brainstorming and came up with an interesting project concept.\nDo you have time this week to discuss its potential impact and feasibility?",
    },
    {
      name: "Olivia Wilson",
      email: "oliviawilson@example.com",
      subject: "Vacation Plans",
      date: "1 week ago",
      teaser:
        "Just a heads up that I'll be taking a two-week vacation next month.\nI'll make sure all my projects are up to date before I leave.",
    },
    {
      name: "James Martin",
      email: "jamesmartin@example.com",
      subject: "Re: Conference Registration",
      date: "1 week ago",
      teaser:
        "I've completed the registration for the upcoming tech conference.\nLet me know if you need any additional information from my end.",
    },
    {
      name: "Sophia White",
      email: "sophiawhite@example.com",
      subject: "Team Dinner",
      date: "1 week ago",
      teaser:
        "To celebrate our recent project success, I'd like to organize a team dinner.\nAre you available next Friday evening? Please let me know your preferences.",
    },
  ],
}

export interface SidebarProfile {
  full_name?: string | null
  email?: string | null
  avatar_url?: string | null
  role?: string | null
  subsidiary?: string | null
}

type TicketCategory = { id: string; name: string }

interface AppSidebarProps extends React.ComponentProps<typeof Sidebar> {
  tickets?: Ticket[]
  userProfile?: SidebarProfile | null
}

export function AppSidebar({ tickets = [], userProfile, ...props }: AppSidebarProps) {
  // Get user role from profile, default to 'user' if not available
  const userRole = userProfile?.role || 'user'
  
  // Get role-based navigation items
  const navMain = getNavigationData(userRole)
  
  const [mails, setMails] = React.useState(data.mails)
  const [hideResolved, setHideResolved] = React.useState(false)
  const { isMobile, setOpen, setOpenMobile } = useSidebar()
  const pathname = usePathname()
  const activeItem = navMain.find((item) =>
    pathname === item.url || (item.url !== "/dashboard" && pathname.startsWith(`${item.url}/`))
  ) || navMain[0]
  const [Categories, setCategories] = React.useState<TicketCategory[]>([])
  
  React.useEffect(() => {
    const fetchCategories = async () => {
      const Categories = await getCategories()
      setCategories(Categories || [])
    }
    fetchCategories()
  }, [])
  
  // Check if we're on tickets page
  const isTicketsPage = pathname.includes('/tickets')

  // Filter tickets based on resolved status
  const filteredTickets = React.useMemo(() => {
    if (!hideResolved) return tickets
    return tickets.filter(ticket =>
      ticket.status !== 'resolved' &&
      ticket.status !== 'closed'
    )
  }, [tickets, hideResolved])

  console.log("ðŸ”§ AppSidebar - userRole:", userRole)
  console.log("ðŸ”§ AppSidebar - navMain items:", navMain.map(item => item.title))
  console.log("ðŸ”§ AppSidebar - isTicketsPage:", isTicketsPage)
  console.log("ðŸ”§ AppSidebar - tickets received:", tickets.length)
  console.log("ðŸ”§ AppSidebar - filtered tickets:", filteredTickets.length, "hideResolved:", hideResolved)


  return (
    <Sidebar
      collapsible="icon"
      className="overflow-hidden border-r border-slate-200/80 bg-slate-50/70 shadow-[4px_0_18px_-14px_rgba(15,23,42,0.25)] *:data-[sidebar=sidebar]:flex-row"
      {...props}
    >
      {/* This is the first sidebar */}
      {/* We disable collapsible and adjust width to icon. */}
      {/* This will make the sidebar appear as icons. */}
      <Sidebar
        collapsible="none"
        className={`${isMobile ? "w-full!" : "w-[calc(var(--sidebar-width-icon)+1px)]!"} border-r border-slate-200/80 bg-white`}
      >
        <SidebarHeader className={isMobile ? "px-4 pb-4 pt-5" : "px-1.5 pb-2 pt-3"}>
          <div className="flex items-center justify-between gap-2">
            <SidebarMenu className={isMobile ? "min-w-0 flex-1" : undefined}>
              <SidebarMenuItem>
                <SidebarMenuButton
                  size="lg"
                  asChild
                  className={isMobile
                    ? "h-12 w-full justify-start gap-3 rounded-xl px-2 transition-colors duration-200 hover:bg-blue-50 hover:text-blue-700"
                    : "mx-auto size-11 justify-center rounded-xl p-1 transition-colors duration-200 hover:bg-blue-50 hover:text-blue-700"}
                >
                  <Link href="/dashboard" aria-label="Retour au tableau de bord">
                    <Image
                      src="/favicon.ico"
                      alt=""
                      width={32}
                      height={32}
                      unoptimized
                      className="size-8 shrink-0 object-contain"
                    />
                    {isMobile && (
                        <span className="truncate text-sm font-semibold tracking-tight text-slate-800">
                        Gestion des tickets
                      </span>
                    )}
                  </Link>
                </SidebarMenuButton>
              </SidebarMenuItem>
            </SidebarMenu>
            {isMobile && (
              <button
                type="button"
                onClick={() => setOpenMobile(false)}
                aria-label="Fermer la navigation"
                className="grid size-10 shrink-0 place-items-center rounded-lg text-slate-500 transition-colors duration-150 hover:bg-slate-100 hover:text-slate-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500/30"
              >
                <X className="size-5" strokeWidth={1.75} />
              </button>
            )}
          </div>
        </SidebarHeader>
        <SidebarContent className={isMobile ? "px-3 py-3" : "py-3"}>
          <SidebarGroup className={isMobile ? "px-1 py-0" : "px-1.5 py-0 md:px-1.5"}>
            <SidebarGroupContent>
              <SidebarMenu>
                {navMain.map((item) => (
                  <SidebarMenuItem key={item.title}>
                    <SidebarMenuButton
                      tooltip={isMobile ? undefined : {
                        children: item.title,
                        hidden: false,
                      }}
                      asChild
                      isActive={activeItem?.title === item.title}
                    className={`${isMobile
                        ? "h-11 w-full justify-start gap-3 rounded-xl px-3"
                        : "relative mx-auto size-11 justify-center rounded-xl px-0"} text-slate-500 hover:bg-slate-100 hover:text-slate-900 data-[active=true]:bg-blue-50 data-[active=true]:text-blue-700 data-[active=true]:ring-blue-100 transition-all duration-200 ease-out focus-visible:ring-2 focus-visible:ring-blue-500/30 active:[&>svg]:scale-125 data-[active=true]:font-semibold data-[active=true]:shadow-sm data-[active=true]:ring-1 [&>svg]:!size-5 [&>svg]:rounded-md [&>svg]:stroke-[1.8] [&>svg]:transition-transform [&>svg]:duration-150 data-[active=true]:[&>svg]:!size-5`}
                    >
                      <Link
                        href={item.url}
                        onClick={() => {
                          const mail = data.mails.sort(() => Math.random() - 0.5)
                          setMails(
                            mail.slice(
                              0,
                              Math.max(5, Math.floor(Math.random() * 10) + 1)
                            )
                          )
                          if (isMobile) setOpenMobile(false)
                          else setOpen(true)
                        }}
                      >
                        <item.icon />
                        <span className={isMobile ? "truncate text-sm font-medium" : "sr-only"}>
                          {item.title}
                        </span>
                      </Link>
                    </SidebarMenuButton>
                  </SidebarMenuItem>
                ))}
              </SidebarMenu>
            </SidebarGroupContent>
          </SidebarGroup>
        </SidebarContent>
        <SidebarFooter className={isMobile ? "border-t border-slate-200 px-4 py-3" : "border-t border-slate-200 px-1.5 py-3"}>
          <NavUser user={{
            name: userProfile?.full_name || userProfile?.email || data.user.name,
            email: userProfile?.email || data.user.email,
            avatar: userProfile?.avatar_url || data.user.avatar,
            role: userProfile?.role || undefined,
          }} />
        </SidebarFooter>
      </Sidebar>

      {/* This is the second sidebar */}
      {/* We disable collapsible and let it fill remaining space */}

      <Sidebar collapsible="none" className="hidden flex-1 md:flex">
        <SidebarHeader className="gap-3.5 border-b p-4">
          <div className="flex w-full items-center justify-between">
            <div className="text-foreground text-base font-medium">
              {activeItem?.title}
            </div>
            <Label className="flex items-center gap-2 text-sm">
              <span>Masquer les tickets rÃ©solus</span>
              <Switch
                className="shadow-none"
                checked={hideResolved}
                onCheckedChange={setHideResolved}
              />
            </Label>
          </div>
          <div className="flex justify-center items-center gap-2">
            <SidebarInput  className="w-full h-full" placeholder="Rechercher un ticket..." />
            <TicketCreateDialog categories={Categories} smicIcon={true} />
          </div>

        </SidebarHeader>
        <SidebarContent>
          <SidebarGroup className="px-0">
            <SidebarGroupContent>
              {isTicketsPage ? (
                // Show tickets if on tickets page
                filteredTickets.length > 0 ? (
                  filteredTickets.map((ticket) => (
                    <Link
                      href={`/dashboard/tickets/${ticket.id}`}
                      key={ticket.id}
                      className="group relative hover:bg-sidebar-accent hover:text-sidebar-accent-foreground flex items-start gap-3 border-b px-4 py-3 text-sm transition-colors last:border-b-0"
                    >
                      {/* Avatar */}
                      <Avatar className="h-10 w-10 flex-shrink-0 mt-0.5">
                        <AvatarFallback className={`text-sm text-white font-semibold ${
                          // Generate consistent color based on creator name
                          (() => {
                            const colors = [
                              'bg-gradient-to-br from-blue-500 to-blue-600',
                              'bg-gradient-to-br from-green-500 to-green-600', 
                              'bg-gradient-to-br from-purple-500 to-purple-600',
                              'bg-gradient-to-br from-pink-500 to-pink-600',
                              'bg-gradient-to-br from-indigo-500 to-indigo-600',
                              'bg-gradient-to-br from-red-500 to-red-600',
                              'bg-gradient-to-br from-orange-500 to-orange-600',
                              'bg-gradient-to-br from-teal-500 to-teal-600',
                              'bg-gradient-to-br from-cyan-500 to-cyan-600',
                              'bg-gradient-to-br from-emerald-500 to-emerald-600',
                              'bg-gradient-to-br from-violet-500 to-violet-600',
                              'bg-gradient-to-br from-rose-500 to-rose-600'
                            ];
                            const name = ticket.creator_name || 'Unknown';
                            const hash = name.split('').reduce((acc, char) => acc + char.charCodeAt(0), 0);
                            return colors[hash % colors.length];
                          })()
                        }`}>
                          {ticket.creator_name?.split(' ').map(n => n.charAt(0)).join('').slice(0, 2) || 'U'}
                        </AvatarFallback>
                      </Avatar>

                      {/* Content */}
                      <div className="flex-1 min-w-0 space-y-1">
                        {/* Header line */}
                        <div className="flex items-center justify-between gap-2">
                          <div className="flex items-center gap-2 min-w-0">
                            <span className="font-medium text-sm text-sidebar-foreground truncate">
                              {ticket.creator_name || 'Unknown User'}
                            </span>
                            <span className="text-xs text-muted-foreground whitespace-nowrap">
                              {isTicketStatus(ticket.status)
                                ? statusConfig[ticket.status].label
                                : ticket.status}
                            </span>
                            <span className="text-xs text-muted-foreground font-mono whitespace-nowrap">
                              {ticket.ticket_number}
                            </span>
                          </div>
                          {(ticket.unread_count ?? 0) > 0 && (
                            <Badge variant="destructive" className="text-xs h-5 px-2 bg-red-500 text-white rounded-full font-medium">
                              {ticket.unread_count} new
                            </Badge>
                          )}
                        </div>

                        {/* Ticket title */}
                        <h4 className="font-medium text-sm text-sidebar-foreground line-clamp-2 leading-snug group-hover:text-sidebar-accent-foreground">
                          {ticket.title}
                        </h4>

                        {/* Footer with badges and time */}
                        <div className="flex items-center justify-between gap-2 mt-2">
                          <div className="flex items-center gap-2">
                            {isTicketStatus(ticket.status) && isTicketPriority(ticket.priority) && (
                              <TicketBadges
                                status={ticket.status}
                                priority={ticket.priority}
                                showIcons={true}
                                className="gap-2"
                              />
                            )}
                          </div>
                          <span className="text-xs text-muted-foreground whitespace-nowrap">
                            {ticket.created_at ? new Date(ticket.created_at).toLocaleDateString() : ''}
                          </span>
                        </div>
                      </div>
                    </Link>
                  ))
                ) : (
                  <div className="p-4 text-center text-sm text-gray-500">
                    <div className="space-y-2">
                      <MessageCircle className="w-8 h-8 mx-auto text-gray-400" />
                      <p>No tickets yet</p>
                      <p className="text-xs">Create your first ticket to get started</p>
                    </div>
                  </div>
                )
              ) : (
                // Show mails for other pages (existing behavior)
                mails.map((mail) => (
                  <a
                    href="#"
                    key={mail.email}
                    className="hover:bg-sidebar-accent hover:text-sidebar-accent-foreground flex flex-col items-start gap-2 border-b p-4 text-sm leading-tight whitespace-nowrap last:border-b-0"
                  >
                    <div className="flex w-full items-center gap-2">
                      <span>{mail.name}</span>{" "}
                      <span className="ml-auto text-xs">{mail.date}</span>
                    </div>
                    <span className="font-medium">{mail.subject}</span>
                    <span className="line-clamp-2 w-[260px] text-xs whitespace-break-spaces">
                      {mail.teaser}
                    </span>
                  </a>
                ))
              )}
            </SidebarGroupContent>
          </SidebarGroup>
        </SidebarContent>
      </Sidebar>

    </Sidebar>
  )
}
