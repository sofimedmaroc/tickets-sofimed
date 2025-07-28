import React, { Suspense } from "react"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import { Skeleton } from "@/components/ui/skeleton"
import { Plus, Building, Users } from "lucide-react"
import { DepartmentsDataTable, type Department } from "@/components/departments-data-table"
import { getDepartments, getDepartmentStats } from '@/lib/supabase-server'

// Loading components
function StatsCardsSkeleton() {
  return (
    <div className="grid gap-4 md:grid-cols-3">
      {Array.from({ length: 3 }).map((_, i) => (
        <div key={i} className="rounded-lg border bg-card p-4">
          <div className="flex items-center gap-2">
            <Skeleton className="h-5 w-5" />
            <Skeleton className="h-4 w-[120px]" />
          </div>
          <Skeleton className="h-8 w-[60px] mt-2" />
        </div>
      ))}
    </div>
  )
}

function DepartmentsTableSkeleton() {
  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <Skeleton className="h-10 w-[250px]" />
        <div className="flex items-center gap-2">
          <Skeleton className="h-9 w-[100px]" />
          <Skeleton className="h-9 w-[130px]" />
        </div>
      </div>
      <div className="rounded-lg border">
        <div className="p-4">
          <div className="space-y-3">
            {Array.from({ length: 4 }).map((_, i) => (
              <div key={i} className="flex items-center gap-4">
                <Skeleton className="h-8 w-8 rounded-full" />
                <div className="flex-1 space-y-2">
                  <Skeleton className="h-4 w-[200px]" />
                  <Skeleton className="h-3 w-[150px]" />
                </div>
                <Skeleton className="h-6 w-[100px]" />
                <Skeleton className="h-6 w-[100px]" />
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  )
}

// Stats component that fetches data
async function DepartmentsStats() {
  const [departments, departmentStats] = await Promise.all([
    getDepartments(),
    getDepartmentStats()
  ])

  const totalUsers = departmentStats.reduce((sum, dept) => sum + (dept.user_count || 0), 0)
  const avgUsersPerDept = departments.length > 0 ? Math.round(totalUsers / departments.length) : 0

  return (
    <div className="grid gap-4 md:grid-cols-3">
      <div className="rounded-lg border bg-card p-4">
        <div className="flex items-center gap-2">
          <Building className="h-5 w-5 text-blue-600" />
          <h3 className="text-sm font-medium">Total Departments</h3>
        </div>
        <p className="text-2xl font-bold mt-2">{departments.length}</p>
      </div>
      <div className="rounded-lg border bg-card p-4">
        <div className="flex items-center gap-2">
          <Users className="h-5 w-5 text-green-600" />
          <h3 className="text-sm font-medium">Total Users</h3>
        </div>
        <p className="text-2xl font-bold mt-2">{totalUsers}</p>
      </div>
      <div className="rounded-lg border bg-card p-4">
        <div className="flex items-center gap-2">
          <Badge className="h-5 w-5 text-purple-600" />
          <h3 className="text-sm font-medium">Avg Users per Dept</h3>
        </div>
        <p className="text-2xl font-bold mt-2">{avgUsersPerDept}</p>
      </div>
    </div>
  )
}

// Departments table component that fetches data
async function DepartmentsTable() {
  const departments = await getDepartments()

  // Transform the data to match the expected interface
  const transformedDepartments: Department[] = departments.map(dept => ({
    id: dept.id,
    name: dept.name,
    created_at: dept.created_at,
    updated_at: dept.updated_at,
  }))

  return <DepartmentsDataTable data={transformedDepartments} />
}

export default async function DepartmentsPage() {
  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">Departments</h1>
          <p className="text-muted-foreground">
            Manage your organization's departments and structure
          </p>
        </div>
      </div>

      {/* Stats Cards with Suspense */}
      <Suspense fallback={<StatsCardsSkeleton />}>
        <DepartmentsStats />
      </Suspense>

      {/* Advanced Data Table with Suspense */}
      <Suspense fallback={<DepartmentsTableSkeleton />}>
        <DepartmentsTable />
      </Suspense>
    </div>
  )
} 