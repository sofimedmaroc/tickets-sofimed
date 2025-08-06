"use client"

import { AppSidebar } from "@/components/app-sidebar"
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

interface DashboardLayoutClientProps {
  tickets: Ticket[]
  userProfile: any
  children: React.ReactNode
}

export default function DashboardLayoutClient({ tickets, userProfile, children }: DashboardLayoutClientProps) {
  const pathname = usePathname()
  const isTicketsPage = pathname.includes('tickets')
  const sidebarWidth = isTicketsPage ? "400px" : "50px"
  
  console.log("🏠 DashboardLayoutClient - tickets received:", tickets?.length || 0)

  // Generate breadcrumb items based on current path
  const generateBreadcrumbs = () => {
    const pathSegments = pathname.split('/').filter(Boolean)
    const breadcrumbs = []

    // Always start with Dashboard
    breadcrumbs.push({
      label: 'Dashboard',
      href: '/dashboard',
      isLink: true
    })

    // Process each path segment
    for (let i = 1; i < pathSegments.length; i++) {
      const segment = pathSegments[i]
      const isLast = i === pathSegments.length - 1
      const href = '/' + pathSegments.slice(0, i + 1).join('/')

      let label = segment
      
      // Customize labels for specific segments
      switch (segment) {
        case 'tickets':
          label = 'Tickets'
          break
        case 'users':
          label = 'Users'
          break
        case 'departments':
          label = 'Departments'
          break
        case 'subsidiaries':
          label = 'Subsidiaries'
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
  
  return (
    <SidebarProvider
      style={
        {
          "--sidebar-width": sidebarWidth,
        } as React.CSSProperties
      }
    >
      <AppSidebar tickets={tickets} userProfile={userProfile} />
      <SidebarInset>
        <header className="bg-background sticky top-0 flex shrink-0 items-center gap-2 border-b p-4">
          {isTicketsPage && <SidebarTrigger className="-ml-1" />}
          <Separator
            orientation="vertical"
            className="mr-2 data-[orientation=vertical]:h-4"
          />
          <Breadcrumb>
            <BreadcrumbList>
              {breadcrumbs.map((breadcrumb, index) => (
                <div key={index} className="flex items-center">
                  {index > 0 && <BreadcrumbSeparator className="hidden md:block" />}
                  <BreadcrumbItem className="hidden md:block">
                    {breadcrumb.isLink ? (
                      <BreadcrumbLink href={breadcrumb.href}>
                        {breadcrumb.label}
                      </BreadcrumbLink>
                    ) : (
                      <BreadcrumbPage>{breadcrumb.label}</BreadcrumbPage>
                    )}
                  </BreadcrumbItem>
                </div>
              ))}
            </BreadcrumbList>
          </Breadcrumb>
        </header>
        <div className="flex flex-1 flex-col gap-4 p-4 container mx-auto">
          {children}
        </div>
      </SidebarInset>
    </SidebarProvider>
  )
}