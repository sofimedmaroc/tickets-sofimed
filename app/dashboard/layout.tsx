import { getTickets } from "@/app/dashboard/tickets/_actions"
import { getCurrentUserProfile } from "@/app/dashboard/_actions"
import DashboardLayout from "./dashboard-layout-client"

// Always render dynamically so role changes are reflected immediately
export const dynamic = 'force-dynamic'

export default async function Layout({children}: {children: React.ReactNode}) {
  // Fetch tickets and user profile data on the server
  const [tickets, userProfile] = await Promise.all([
    getTickets(),
    getCurrentUserProfile()
  ])
  
  return <DashboardLayout tickets={tickets} userProfile={userProfile}>{children}</DashboardLayout>
}
