"use client"

import { AppSidebar, type SidebarProfile } from "@/components/app-sidebar"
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
import { usePathname } from 'next/navigation'
import { Ticket } from "@/app/dashboard/tickets/tickets-layout-client"
import React, { useEffect, useState } from 'react'
import Image from "next/image"
import Link from "next/link"
import { Bell, Search, ArrowLeft, PanelLeftClose, PanelLeftOpen } from "lucide-react"
import { TicketsMobileList } from "@/components/tickets-mobile-list"
import { NavUser } from "@/components/nav-user"
import { Button } from "@/components/ui/button"
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"

interface DashboardLayoutClientProps {
  tickets: Ticket[]
  userProfile: SidebarProfile | null
  children: React.ReactNode
}

export default function DashboardLayoutClient({ tickets, userProfile, children }: DashboardLayoutClientProps) {
  const pathname = usePathname()
  const isTicketsPage = pathname.includes('tickets')
  const [isTicketsListVisible, setIsTicketsListVisible] = useState(true)
  const isTicketOpen = /^\/dashboard\/tickets\/[^/]+/.test(pathname)
  const isTicketsIndex = pathname === '/dashboard/tickets'
  const isAdminView = userProfile?.role === "admin" || userProfile?.role === "manager"
  const sidebarWidth = isTicketsPage && isTicketsListVisible ? "calc(220px + min(340px, 42vw))" : "220px"
  const [subsidiaryLogo, setSubsidiaryLogo] = useState<string | null>(null)
  const [isLoadingLogo, setIsLoadingLogo] = useState(false)
  const [isSearchOpen, setIsSearchOpen] = useState(false)
  const [searchQuery, setSearchQuery] = useState("")

  console.log("🏠 DashboardLayoutClient - tickets received:", tickets?.length || 0)

  // Function to get subsidiary logo
  const getSubsidiaryLogo = (subsidiaryName: string) => {
    const logoMap: Record<string, string> = {
      'sofimed': '/logo/sofimed-min.png',
      'sofimed-fz': '/logo/sofimed-fz-min.png',
      'jensen': '/logo/jensen-pompes-min.png',
      'petronaco': '/logo/petronaco-min.png',
      'sonepam': '/logo/sonepam-min.png',
      'said_you': '/logo/said_you.png'
    }

    const normalizedName = subsidiaryName.toLowerCase().replace(/[^a-z0-9]/g, '-')

    for (const [key, logoPath] of Object.entries(logoMap)) {
      if (normalizedName.includes(key) || key.includes(normalizedName)) {
        return logoPath
      }
    }

    return '/logo/sofimed-min.png'
  }

  // Load subsidiary logo when component mounts
  useEffect(() => {
    const loadSubsidiaryLogo = async () => {
      if (!userProfile?.subsidiary) return

      setIsLoadingLogo(true)
      try {
        const logoPath = getSubsidiaryLogo(userProfile.subsidiary)
        setSubsidiaryLogo(logoPath)
      } catch (error) {
        console.error('Error loading subsidiary logo:', error)
        setSubsidiaryLogo('/logo/sofimed-min.png')
      } finally {
        setIsLoadingLogo(false)
      }
    }

    loadSubsidiaryLogo()
  }, [userProfile?.subsidiary])

  useEffect(() => {
    const handleShortcut = (event: KeyboardEvent) => {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "k") {
        event.preventDefault()
        setIsSearchOpen(true)
      }
    }

    window.addEventListener("keydown", handleShortcut)
    return () => window.removeEventListener("keydown", handleShortcut)
  }, [])

  // Generate breadcrumb items based on current path
  const generateBreadcrumbs = () => {
    const pathSegments = pathname.split('/').filter(Boolean)
    const breadcrumbs = []

    // Keep the current workspace clear in the hierarchy.
    breadcrumbs.push({
      label: userProfile?.role === "admin" || userProfile?.role === "manager"
        ? 'Espace Administration'
        : 'Espace utilisateur',
      href: '/dashboard',
      isLink: pathname !== '/dashboard'
    })

    if (pathname === '/dashboard') {
      breadcrumbs.push({
        label: 'Tableau de bord',
        href: undefined,
        isLink: false
      })
    }

    // Process each path segment
    for (let i = 1; i < pathSegments.length; i++) {
      const segment = pathSegments[i]
      const isLast = i === pathSegments.length - 1
      const href = '/' + pathSegments.slice(0, i + 1).join('/')

      let label = segment

      // Customize labels for specific segments
      switch (segment) {
        case 'tickets':
          label = userProfile?.role === "admin" || userProfile?.role === "manager"
            ? 'Tickets'
            : 'Mes tickets'
          break
        case 'profile':
          label = 'Profil'
          break
        case 'users':
          label = 'Utilisateurs'
          break
        case 'departments':
          label = 'Départements'
          break
        case 'subsidiaries':
          label = 'Filiales'
          break
        case 'stock':
          label = 'Stock'
          break
        case 'assignments':
          label = 'Attributions'
          break
        case 'categories':
          label = 'Catégories'
          break
        case 'models':
          label = 'Modèles'
          break
        case 'reports':
          label = 'Rapports'
          break
        default:
          // For dynamic segments like ticket IDs, try to get ticket info
          if (pathSegments[i - 1] === 'tickets' && tickets) {
            const ticket = tickets.find(t => t.id === segment)
            if (ticket) {
              label = `#${ticket.ticket_number || segment.slice(0, 8)}`
            } else {
              label = `#${segment.slice(0, 8)}`
            }
          } else {
            // Capitalize first letter for other segments
            label = segment.charAt(0).toUpperCase() + segment.slice(1)
          }
          break
      }

      breadcrumbs.push({
        label,
        href: isLast ? undefined : href,
        isLink: !isLast
      })
    }

    return breadcrumbs
  }

  const breadcrumbs = generateBreadcrumbs()
  const normalizedQuery = searchQuery.trim().toLocaleLowerCase()
  const searchResults = normalizedQuery
    ? tickets.filter((ticket) => [
        ticket.ticket_number,
        ticket.title,
        ticket.creator_name,
        ticket.department,
        ticket.subsidiary,
      ].some((value) => value?.toLocaleLowerCase().includes(normalizedQuery))).slice(0, 8)
    : []
  const unreadTicketCount = tickets.reduce(
    (total, ticket) => total + (ticket.unread_count || 0),
    0
  )

  return (
    <SidebarProvider
      style={
        {
          "--sidebar-width": sidebarWidth,
          "--sidebar-width-icon": "220px",
        } as React.CSSProperties
      }
    >
      <AppSidebar tickets={tickets} userProfile={userProfile} isTicketsListVisible={isTicketsListVisible} />
      <SidebarInset>
        <header className="sticky top-0 z-30 flex h-16 shrink-0 items-center justify-between gap-3 border-b border-[#E5E7EB] bg-white/95 px-3 backdrop-blur sm:px-5 lg:px-7">
          <div className="flex min-w-0 items-center gap-3">
            <SidebarTrigger
              className="size-9 shrink-0 rounded-lg text-slate-600 transition-colors duration-150 ease-out hover:bg-slate-100 md:hidden"
              aria-label="Ouvrir la navigation"
            />
            {isLoadingLogo ? (
              <div className="hidden h-7 w-24 animate-pulse rounded-md bg-slate-100 lg:block" />
            ) : subsidiaryLogo ? (
              <Image
                src={subsidiaryLogo}
                alt={`${userProfile?.subsidiary || 'Entreprise'} — logo`}
                className="hidden h-7 w-auto max-w-28 object-contain lg:block"
                width={150}
                height={60}
              />
            ) : null}
            {isTicketsPage && (
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => setIsTicketsListVisible((visible) => !visible)}
                aria-pressed={!isTicketsListVisible}
                aria-label={isTicketsListVisible ? "Masquer la liste" : "Afficher la liste"}
                className="hidden h-9 shrink-0 gap-2 rounded-lg px-3 text-xs md:inline-flex"
              >
                {isTicketsListVisible ? (
                  <PanelLeftClose className="size-4" aria-hidden="true" />
                ) : (
                  <PanelLeftOpen className="size-4" aria-hidden="true" />
                )}
                <span>{isTicketsListVisible ? "Masquer la liste" : "Afficher la liste"}</span>
              </Button>
            )}
            {isTicketOpen && (
              <Button
                asChild
                variant="outline"
                size="sm"
                className="h-9 shrink-0 gap-2 rounded-lg px-3 text-xs md:hidden"
              >
                <Link href="/dashboard/tickets" aria-label="Retour à la liste des tickets">
                  <ArrowLeft className="size-4" aria-hidden="true" />
                  Liste
                </Link>
              </Button>
            )}
            {subsidiaryLogo && (
              <Separator orientation="vertical" className="hidden h-6 lg:block" />
            )}
            <div className="min-w-0">
              <h1 className="truncate text-sm font-semibold text-slate-800 md:hidden">
                {breadcrumbs[breadcrumbs.length - 1]?.label}
              </h1>
              <Breadcrumb className="hidden md:block">
                <BreadcrumbList className="flex-nowrap gap-2">
                  {breadcrumbs.map((breadcrumb, index) => (
                    <React.Fragment key={`${breadcrumb.label}-${index}`}>
                      {index > 0 && <BreadcrumbSeparator className="text-slate-300" />}
                      <BreadcrumbItem className="min-w-0">
                        {breadcrumb.isLink ? (
                          <BreadcrumbLink
                            href={breadcrumb.href}
                            className="whitespace-nowrap text-slate-500 transition-colors hover:text-blue-700"
                          >
                            {breadcrumb.label}
                          </BreadcrumbLink>
                        ) : (
                          <BreadcrumbPage className="truncate font-semibold text-slate-800">
                            {breadcrumb.label}
                          </BreadcrumbPage>
                        )}
                      </BreadcrumbItem>
                    </React.Fragment>
                  ))}
                </BreadcrumbList>
              </Breadcrumb>
            </div>
          </div>
          <div className="flex shrink-0 items-center gap-1 sm:gap-2">
            <Button
              type="button"
              variant="ghost"
              onClick={() => setIsSearchOpen(true)}
              className="h-9 gap-2 rounded-lg px-2.5 text-slate-500 transition-colors duration-150 ease-out hover:bg-slate-100 hover:text-slate-800 sm:border sm:border-[#E5E7EB] sm:bg-slate-50"
              aria-label="Rechercher un ticket"
            >
              <Search className="size-[18px]" strokeWidth={1.75} />
              <span className="hidden text-sm font-normal sm:inline">Rechercher</span>
              <kbd className="hidden rounded border border-slate-200 bg-white px-1.5 py-0.5 text-[10px] font-medium text-slate-400 lg:inline">
                Ctrl K
              </kbd>
            </Button>
            <Button
              asChild
              variant="ghost"
              size="icon"
              className="relative size-9 rounded-lg text-slate-500 transition-colors duration-150 ease-out hover:bg-slate-100 hover:text-slate-800"
            >
              <Link
                href="/dashboard/tickets"
                aria-label={unreadTicketCount > 0
                  ? `${unreadTicketCount} notifications non lues, ouvrir les tickets`
                  : "Ouvrir le suivi des tickets"}
                title="Suivi des tickets"
              >
                <Bell className="size-[18px]" strokeWidth={1.75} />
                {unreadTicketCount > 0 && (
                  <span className="absolute -right-0.5 -top-0.5 grid min-h-4 min-w-4 place-items-center rounded-full bg-rose-600 px-1 text-[9px] font-bold leading-none text-white ring-2 ring-white">
                    {unreadTicketCount > 99 ? "99+" : unreadTicketCount}
                  </span>
                )}
              </Link>
            </Button>
            <span className="mx-1 hidden h-6 w-px bg-[#E5E7EB] sm:block" />
            <NavUser
              variant="header"
              user={{
                name: userProfile?.full_name || userProfile?.email || "Utilisateur",
                email: userProfile?.email || "",
                avatar: userProfile?.avatar_url || null,
                role: userProfile?.role || undefined,
              }}
            />
          </div>
        </header>
        <div className="flex min-w-0 flex-1 flex-col gap-4 p-4 container mx-auto">
          {isTicketsIndex && isAdminView && (
            <div className="md:hidden">
              <TicketsMobileList tickets={tickets} />
            </div>
          )}
          <div className={isTicketsIndex && isAdminView ? "hidden md:flex md:flex-1 md:flex-col" : "contents"}>
            {children}
          </div>
        </div>
      </SidebarInset>
      <Dialog
        open={isSearchOpen}
        onOpenChange={(open) => {
          setIsSearchOpen(open)
          if (!open) setSearchQuery("")
        }}
      >
        <DialogContent className="overflow-hidden rounded-2xl border-[#E5E7EB] p-0 shadow-2xl sm:max-w-xl">
          <DialogHeader className="border-b border-slate-100 bg-white px-5 py-4">
            <DialogTitle className="text-base font-semibold text-slate-900">
              Recherche rapide
            </DialogTitle>
            <DialogDescription className="text-sm text-slate-500">
              Recherchez par référence, titre, demandeur ou service.
            </DialogDescription>
          </DialogHeader>
          <div className="flex items-center gap-3 border-b border-slate-100 px-5">
            <Search className="size-5 shrink-0 text-slate-400" strokeWidth={1.75} />
            <input
              autoFocus
              type="search"
              value={searchQuery}
              onChange={(event) => setSearchQuery(event.target.value)}
              placeholder="Ex. TCK-1042 ou imprimante..."
              className="h-12 min-w-0 flex-1 bg-transparent text-sm text-slate-900 outline-none placeholder:text-slate-400"
              aria-label="Rechercher dans les tickets"
            />
            <kbd className="rounded border border-slate-200 px-1.5 py-0.5 text-[10px] text-slate-400">ESC</kbd>
          </div>
          <div className="max-h-[min(60vh,24rem)] overflow-y-auto p-2">
            {!normalizedQuery ? (
              <p className="px-3 py-8 text-center text-sm text-slate-500">
                Saisissez un terme pour rechercher dans les tickets accessibles.
              </p>
            ) : searchResults.length ? (
              searchResults.map((ticket) => (
                <DialogClose asChild key={ticket.id}>
                  <Link
                    href={`/dashboard/tickets/${ticket.id}`}
                    className="flex min-w-0 items-center gap-3 rounded-xl px-3 py-3 transition-colors duration-150 hover:bg-blue-50 focus-visible:bg-blue-50 focus-visible:outline-none"
                  >
                    <span className="grid size-9 shrink-0 place-items-center rounded-lg bg-blue-50 text-blue-700">
                      <Search className="size-4" strokeWidth={1.75} />
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-sm font-medium text-slate-800">{ticket.title}</span>
                      <span className="mt-0.5 block truncate text-xs text-slate-500">
                        #{ticket.ticket_number} · {ticket.creator_name || "Ticket"}
                      </span>
                    </span>
                  </Link>
                </DialogClose>
              ))
            ) : (
              <p className="px-3 py-8 text-center text-sm text-slate-500">
                Aucun ticket accessible ne correspond à cette recherche.
              </p>
            )}
          </div>
        </DialogContent>
      </Dialog>
    </SidebarProvider>
  )
}
