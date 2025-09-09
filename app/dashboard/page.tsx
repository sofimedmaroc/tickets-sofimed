// @ts-nocheck
import { Suspense } from 'react'
import type { ReactElement } from 'react'
import { Metadata } from 'next'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Skeleton } from "@/components/ui/skeleton"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { 
  Users, 
  Ticket, 
  Building, 
  AlertTriangle,
  TrendingUp,
  Clock,
  Activity,
  Package,
  FileText,
  Plus,
  Settings,
  BarChart3
} from "lucide-react"
import Link from "next/link"
import { 
  getEnhancedDashboardStats
} from '@/lib/supabase-server'
import { createClient } from '@/utils/supabase/server'
import { redirect } from 'next/navigation'

export const metadata: Metadata = {
  title: 'Dashboard',
  description: 'Tableau de bord principal du système de tickets internes'
}

/**
 * Get current user profile with role information
 */
async function getCurrentUserProfile() {
  try {
    const supabase = await createClient()
    const { data: { user }, error: authError } = await supabase.auth.getUser()
    
    if (authError || !user) {
      console.error('Error getting current user:', authError)
      return null
    }

    const { data: profile, error: profileError } = await supabase
      .from('profiles')
      .select('id, full_name, email, role, department, subsidiary')
      .eq('id', user.id)
      .single()

    if (profileError) {
      console.error('Error getting current user profile:', profileError)
      return null
    }

    return profile
  } catch (error) {
    console.error('Exception getting current user profile:', error)
    return null
  }
}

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
      {Array.from({ length: 8 }).map((_, i) => (
        <StatsCardSkeleton key={i} />
      ))}
    </div>
  )
}

function ChartSkeleton() {
  return (
    <Card>
      <CardHeader>
        <Skeleton className="h-6 w-[200px]" />
        <Skeleton className="h-4 w-[300px]" />
      </CardHeader>
      <CardContent>
        <Skeleton className="h-[300px] w-full" />
      </CardContent>
    </Card>
  )
}

// Enhanced Stats component
async function DashboardStats() {
  const stats = await getEnhancedDashboardStats()

  return (
    <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
      {/* Active Users */}
      <Card>
        <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
          <CardTitle className="text-sm font-medium">Active Users</CardTitle>
          <Users className="h-4 w-4 text-muted-foreground" />
        </CardHeader>
        <CardContent>
          <div className="text-2xl font-bold">{stats.users.active}</div>
          <p className="text-xs text-muted-foreground">
            {stats.users.total} total users
          </p>
        </CardContent>
      </Card>

      {/* Open Tickets */}
      <Card>
        <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
          <CardTitle className="text-sm font-medium">Open Tickets</CardTitle>
          <Ticket className="h-4 w-4 text-muted-foreground" />
        </CardHeader>
        <CardContent>
          <div className="text-2xl font-bold">{stats.tickets.open}</div>
          <p className="text-xs text-muted-foreground">
            {stats.tickets.high_priority} high priority
          </p>
        </CardContent>
      </Card>

      {/* Stock Items */}
      <Card>
        <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
          <CardTitle className="text-sm font-medium">Stock Items</CardTitle>
          <Package className="h-4 w-4 text-muted-foreground" />
        </CardHeader>
        <CardContent>
          <div className="text-2xl font-bold">{stats.stock.total_models}</div>
          <p className="text-xs text-muted-foreground">
            ${stats.stock.total_value.toLocaleString()} value
          </p>
        </CardContent>
      </Card>

      {/* System Activity */}
      <Card>
        <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
          <CardTitle className="text-sm font-medium">System Activity</CardTitle>
          <Activity className="h-4 w-4 text-muted-foreground" />
        </CardHeader>
        <CardContent>
          <div className="text-2xl font-bold">{stats.system.logs_today}</div>
          <p className="text-xs text-muted-foreground">
            {stats.system.logs_this_week} this week
          </p>
        </CardContent>
      </Card>
    </div>
  )
}



// Recent Activity Table with better structure and icons


// Quick Actions component
function QuickActions() {
  return (
    <Card>
      <CardHeader>
        <CardTitle>Quick Actions</CardTitle>
        <CardDescription>
          Common tasks and shortcuts for managing your support system
        </CardDescription>
      </CardHeader>
      <CardContent className="grid gap-4 md:grid-cols-3">
        <Button asChild className="h-auto flex-col gap-2 p-4">
          <Link href="/dashboard/tickets">
            <Ticket className="h-6 w-6" />
            <span>New Ticket</span>
          </Link>
        </Button>
        
        <Button asChild variant="outline" className="h-auto flex-col gap-2 p-4">
          <Link href="/dashboard/users">
            <Users className="h-6 w-6" />
            <span>Users</span>
          </Link>
        </Button>
        
        <Button asChild variant="outline" className="h-auto flex-col gap-2 p-4">
          <Link href="/dashboard/stock">
            <Package className="h-6 w-6" />
            <span>Stock</span>
          </Link>
        </Button>
      </CardContent>
    </Card>
  )
}

export default async function DashboardPage() {
  // Check user role and redirect if not admin
  const userProfile = await getCurrentUserProfile()
  
  if (!userProfile) {
    // If no profile found, redirect to login
    redirect('/auth/login')
  }
  
  if (userProfile.role !== 'admin') {
    // Redirect non-admin users to tickets page
    redirect('/dashboard/tickets')
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div>
        <h1 className="text-3xl font-bold tracking-tight">Dashboard</h1>
        <p className="text-muted-foreground">
          Overview of your support system
        </p>
      </div>

      {/* Stats Cards with Suspense */}
      <Suspense fallback={<DashboardStatsSkeleton />}>
        {/* @ts-expect-error Async Server Component */}
        <DashboardStats />
      </Suspense>

      {/* Quick Actions */}
      <QuickActions />


    </div>
  )
}