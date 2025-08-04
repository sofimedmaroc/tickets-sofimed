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
  children: React.ReactNode
}

export default function DashboardLayoutClient({ tickets, children }: DashboardLayoutClientProps) {
  const pathname = usePathname()
  const isTicketsPage = pathname.includes('tickets')
  const sidebarWidth = isTicketsPage ? "400px" : "50px"
  
  console.log("🏠 DashboardLayoutClient - tickets received:", tickets?.length || 0)
  
  return (
    <SidebarProvider
      style={
        {
          "--sidebar-width": sidebarWidth,
        } as React.CSSProperties
      }
    >
      <AppSidebar tickets={tickets} />
      <SidebarInset>
        <header className="bg-background sticky top-0 flex shrink-0 items-center gap-2 border-b p-4">
          {isTicketsPage && <SidebarTrigger className="-ml-1" />}
          <Separator
            orientation="vertical"
            className="mr-2 data-[orientation=vertical]:h-4"
          />
          <Breadcrumb>
            <BreadcrumbList>
              <BreadcrumbItem className="hidden md:block">
                <BreadcrumbLink href="/dashboard">Dashboard</BreadcrumbLink>
              </BreadcrumbItem>
              <BreadcrumbSeparator className="hidden md:block" />
              <BreadcrumbItem>
                <BreadcrumbPage>Overview</BreadcrumbPage>
              </BreadcrumbItem>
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