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
import { getTickets } from "@/app/dashboard/tickets/_actions"
import { getCurrentUserProfile } from "@/app/dashboard/_actions"
import DashboardLayout from "./dashboard-layout-client"

export default async function Layout({children}: {children: React.ReactNode}) {
  // Fetch tickets and user profile data on the server
  const [tickets, userProfile] = await Promise.all([
    getTickets(),
    getCurrentUserProfile()
  ])
  
  return <DashboardLayout tickets={tickets} userProfile={userProfile}>{children}</DashboardLayout>
}
