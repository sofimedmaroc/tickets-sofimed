import { getTickets } from "@/app/dashboard/tickets/_actions"
import { getCurrentUserProfile } from "@/app/dashboard/_actions"
import DashboardLayout from "./dashboard-layout-client"
import { getConfirmedTicketIds } from "@/lib/ticket-confirmations"

// Always render dynamically so role changes are reflected immediately
export const dynamic = 'force-dynamic'

export default async function Layout({children}: {children: React.ReactNode}) {
  // Fetch tickets and user profile data on the server
  const [tickets, userProfile] = await Promise.all([
    getTickets(),
    getCurrentUserProfile()
  ])

  const resolvedIds = tickets.filter((ticket) => ticket.status === "resolved").map((ticket) => ticket.id)
  const confirmedIds = await getConfirmedTicketIds(resolvedIds)
  const ticketsWithConfirmations = tickets.map((ticket) => ({
    ...ticket,
    resolution_confirmed: confirmedIds.has(ticket.id),
  }))

  return <DashboardLayout tickets={ticketsWithConfirmations} userProfile={userProfile}>{children}</DashboardLayout>
}
