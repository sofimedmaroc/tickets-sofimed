import React, { Suspense } from "react"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import { Skeleton } from "@/components/ui/skeleton"
import { Plus, Building, Users } from "lucide-react"
import { UsersDataTable, type User } from "@/components/users-data-table"
import { getUsers, getDepartmentStats } from '@/lib/supabase-server'

// Loading components
function StatsCardsSkeleton() {
  return (
    <div className="grid gap-4 md:grid-cols-4">
      {Array.from({ length: 4 }).map((_, i) => (
        <div key={i} className="rounded-lg border bg-card p-4">
          <div className="flex items-center gap-2">
            <Skeleton className="h-5 w-5" />
            <Skeleton className="h-4 w-[100px]" />
          </div>
          <Skeleton className="h-8 w-[60px] mt-2" />
        </div>
      ))}
    </div>
  )
}

function UsersTableSkeleton() {
  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <Skeleton className="h-10 w-[250px]" />
        <div className="flex items-center gap-2">
          <Skeleton className="h-9 w-[100px]" />
          <Skeleton className="h-9 w-[100px]" />
        </div>
      </div>
      <div className="rounded-lg border">
        <div className="p-4">
          <div className="space-y-3">
            {Array.from({ length: 5 }).map((_, i) => (
              <div key={i} className="flex items-center gap-4">
                <Skeleton className="h-8 w-8 rounded-full" />
                <div className="flex-1 space-y-2">
                  <Skeleton className="h-4 w-[200px]" />
                  <Skeleton className="h-3 w-[150px]" />
                </div>
                <Skeleton className="h-6 w-[80px]" />
                <Skeleton className="h-6 w-[80px]" />
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  )
}

// Stats component that fetches data
async function UsersStats() {
  const [users, departmentStats] = await Promise.all([
    getUsers(),
    getDepartmentStats()
  ])

  const activeUsers = users.filter(u => u.is_active).length
  const totalDepartments = departmentStats.length
  const adminUsers = users.filter(u => u.role === 'admin').length

  return (
    <div className="grid gap-4 md:grid-cols-4">
      <div className="rounded-lg border bg-card p-4">
        <div className="flex items-center gap-2">
          <Users className="h-5 w-5 text-blue-600" />
          <h3 className="text-sm font-medium">Total Users</h3>
        </div>
        <p className="text-2xl font-bold mt-2">{users.length}</p>
      </div>
      <div className="rounded-lg border bg-card p-4">
        <div className="flex items-center gap-2">
          <Badge className="h-5 w-5 text-green-600" />
          <h3 className="text-sm font-medium">Active Users</h3>
        </div>
        <p className="text-2xl font-bold mt-2">{activeUsers}</p>
      </div>
      <div className="rounded-lg border bg-card p-4">
        <div className="flex items-center gap-2">
          <Building className="h-5 w-5 text-purple-600" />
          <h3 className="text-sm font-medium">Departments</h3>
        </div>
        <p className="text-2xl font-bold mt-2">{totalDepartments}</p>
      </div>
      <div className="rounded-lg border bg-card p-4">
        <div className="flex items-center gap-2">
          <Users className="h-5 w-5 text-orange-600" />
          <h3 className="text-sm font-medium">Admins</h3>
        </div>
        <p className="text-2xl font-bold mt-2">{adminUsers}</p>
      </div>
    </div>
  )
}

// Users table component that fetches data
async function UsersTable() {
  const users = await getUsers()

  // Transform the data to match the expected interface
  const transformedUsers: User[] = users.map(user => ({
    id: user.id,
    full_name: user.full_name || '',
    email: user.email || '',
    department: user.department || '',
    subsidiary: user.subsidiary || '',
    job_title: user.job_title,
    phone_number: user.phone_number,
    role: user.role as 'user' | 'agent' | 'admin',
    is_active: user.is_active ?? true,
    created_at: user.created_at,
    updated_at: user.updated_at,
  }))

  return <UsersDataTable data={transformedUsers} />
}

export default async function UsersPage() {
  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">Users</h1>
          <p className="text-muted-foreground">
            Manage your organization's users and permissions
          </p>
        </div>
      </div>

      {/* Stats Cards with Suspense */}
      <Suspense fallback={<StatsCardsSkeleton />}>
        <UsersStats />
      </Suspense>

      {/* Advanced Data Table with Suspense */}
      <Suspense fallback={<UsersTableSkeleton />}>
        <UsersTable />
      </Suspense>
    </div>
  )
} 