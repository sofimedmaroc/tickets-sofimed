import { Suspense } from 'react'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Skeleton } from "@/components/ui/skeleton"
import { 
  Users, 
  Ticket, 
  Building, 
  AlertTriangle,
  TrendingUp,
  Clock
} from "lucide-react"
import Link from "next/link"
import { getDashboardStats } from '@/lib/supabase-server'
import { IconTest } from '@/components/icon-test'
import { BadgeShowcase } from '@/components/badge-showcase'

// Loading components
function StatsCardSkeleton() {
  return (
    <Card>
      <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
        <Skeleton className="h-4 w-[100px]" />
        <Skeleton className="h-4 w-4" />
      </CardHeader>
      <CardContent>
        <Skeleton className="h-8 w-[60px] mb-2" />
        <Skeleton className="h-3 w-[120px]" />
      </CardContent>
    </Card>
  )
}

function DashboardStatsSkeleton() {
  return (
    <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
      {Array.from({ length: 4 }).map((_, i) => (
        <StatsCardSkeleton key={i} />
      ))}
    </div>
  )
}

// Stats component that fetches data
async function DashboardStats() {
  const stats = await getDashboardStats()

  return (
    <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
      <Card>
        <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
          <CardTitle className="text-sm font-medium">Total Users</CardTitle>
          <Users className="h-4 w-4 text-muted-foreground" />
        </CardHeader>
        <CardContent>
          <div className="text-2xl font-bold">{stats.users.total}</div>
          <p className="text-xs text-muted-foreground">
            {stats.users.active} active users
          </p>
        </CardContent>
      </Card>

      <Card>
        <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
          <CardTitle className="text-sm font-medium">Open Tickets</CardTitle>
          <Ticket className="h-4 w-4 text-muted-foreground" />
        </CardHeader>
        <CardContent>
          <div className="text-2xl font-bold">{stats.tickets.open}</div>
          <p className="text-xs text-muted-foreground">
            {stats.tickets.total} total tickets
          </p>
        </CardContent>
      </Card>

      <Card>
        <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
          <CardTitle className="text-sm font-medium">Departments</CardTitle>
          <Building className="h-4 w-4 text-muted-foreground" />
        </CardHeader>
        <CardContent>
          <div className="text-2xl font-bold">{stats.departments.total}</div>
          <p className="text-xs text-muted-foreground">
            Active departments
          </p>
        </CardContent>
      </Card>

      <Card>
        <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
          <CardTitle className="text-sm font-medium">High Priority</CardTitle>
          <AlertTriangle className="h-4 w-4 text-muted-foreground" />
        </CardHeader>
        <CardContent>
          <div className="text-2xl font-bold">{stats.tickets.high_priority}</div>
          <p className="text-xs text-muted-foreground">
            Urgent tickets
          </p>
        </CardContent>
      </Card>
    </div>
  )
}

// Quick actions component
function QuickActions() {
  return (
    <Card>
      <CardHeader>
        <CardTitle>Quick Actions</CardTitle>
        <CardDescription>
          Common tasks and shortcuts for managing your support system
        </CardDescription>
      </CardHeader>
      <CardContent className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
        <Button asChild className="h-auto flex-col gap-2 p-4">
          <Link href="/dashboard/tickets/new">
            <Ticket className="h-6 w-6" />
            <span>New Ticket</span>
          </Link>
        </Button>
        
        <Button asChild variant="outline" className="h-auto flex-col gap-2 p-4">
          <Link href="/dashboard/users">
            <Users className="h-6 w-6" />
            <span>Manage Users</span>
          </Link>
        </Button>
        
        <Button asChild variant="outline" className="h-auto flex-col gap-2 p-4">
          <Link href="/dashboard/departments">
            <Building className="h-6 w-6" />
            <span>Departments</span>
          </Link>
        </Button>
        
        <Button asChild variant="outline" className="h-auto flex-col gap-2 p-4">
          <Link href="/dashboard/reports">
            <TrendingUp className="h-6 w-6" />
            <span>View Reports</span>
          </Link>
        </Button>
      </CardContent>
    </Card>
  )
}

// Recent activity component (placeholder for now)
function RecentActivity() {
  return (
    <Card>
      <CardHeader>
        <CardTitle>Recent Activity</CardTitle>
        <CardDescription>
          Latest tickets and system updates
        </CardDescription>
      </CardHeader>
      <CardContent>
        <div className="space-y-4">
          {Array.from({ length: 5 }).map((_, i) => (
            <div key={i} className="flex items-center gap-4">
              <div className="h-2 w-2 rounded-full bg-blue-500" />
              <div className="flex-1 space-y-1">
                <p className="text-sm font-medium leading-none">
                  New ticket created by John Doe
                </p>
                <p className="text-sm text-muted-foreground">
                  Network connectivity issue in Building A
                </p>
              </div>
              <div className="flex items-center gap-1 text-xs text-muted-foreground">
                <Clock className="h-3 w-3" />
                2 min ago
              </div>
            </div>
          ))}
        </div>
        <div className="mt-4">
          <Button asChild variant="outline" size="sm" className="w-full">
            <Link href="/dashboard/tickets">View All Activity</Link>
          </Button>
        </div>
      </CardContent>
    </Card>
  )
}

export default async function DashboardPage() {
  return (
    <div className="space-y-6">
      {/* Header */}
      <div>
        <h1 className="text-3xl font-bold tracking-tight">Dashboard</h1>
        <p className="text-muted-foreground">
          Overview of your support ticket system
        </p>
      </div>

      {/* Stats Cards with Suspense */}
      <Suspense fallback={<DashboardStatsSkeleton />}>
        <DashboardStats />
      </Suspense>

      {/* Content Grid */}
      <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-3">
        {/* Quick Actions - spans 2 columns on large screens */}
        <div className="lg:col-span-2">
          <QuickActions />
        </div>

        {/* Recent Activity - spans 1 column */}
        <div className="lg:col-span-1">
          <RecentActivity />
        </div>
      </div>

      {/* Debug: Icon and Badge Testing */}
      <div className="mt-8 space-y-6">
        <IconTest />
        <BadgeShowcase />
      </div>
    </div>
  )
}