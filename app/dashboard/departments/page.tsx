// @ts-nocheck
import React, { Suspense } from "react"
import { Metadata } from 'next'
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import { Skeleton } from "@/components/ui/skeleton"
import { Plus, Building, Users } from "lucide-react"
import { DepartmentsDataTable, type Department } from "@/components/departments-data-table"
import { getDepartments, getDepartmentStats } from '@/lib/supabase-server'
import { Separator } from "@/components/ui/separator"
import { getCurrentUserProfile } from '@/app/dashboard/_actions'
import { redirect } from 'next/navigation'

export const metadata: Metadata = {
  title: 'Departments',
  description: 'Gestion des départements'
}

// Loading components
function StatsCardsSkeleton() {
  return (
    <div className="grid gap-4 md:grid-cols-4">
      {Array.from({ length: 4 }).map((_, i) => (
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
  const activeDepartments = departments.filter(dept => dept.name).length // Simple active check

  // Calculate percentages and ratios
  const totalDepartments = departments.length
  const activePercentage = totalDepartments > 0 ? ((activeDepartments / totalDepartments) * 100).toFixed(1) : '0.0'
  const userDistribution = totalUsers > 0 ? ((totalUsers / Math.max(totalDepartments, 1))).toFixed(1) : '0.0'
  
  return (
    <div className="grid gap-4 md:grid-cols-4">
      <div className="rounded-lg border border-gray-200 bg-white p-6 shadow-sm">
        <p className="text-sm font-medium text-gray-600 mb-2">Total des Départements</p>
        <div className="flex items-baseline gap-2">
          <h3 className="text-3xl font-bold text-gray-900">{totalDepartments}</h3>
          <span className="text-sm text-gray-500">dépts</span>
        </div>
      </div>
      
      <div className="rounded-lg border border-gray-200 bg-white p-6 shadow-sm">
        <p className="text-sm font-medium text-gray-600 mb-2">Taux d'Activité</p>
        <div className="flex items-baseline gap-2">
          <h3 className="text-3xl font-bold text-gray-900">{activePercentage}%</h3>
          <span className="text-sm text-gray-500">sur {totalDepartments} dépts</span>
        </div>
      </div>
      
      <div className="rounded-lg border border-gray-200 bg-white p-6 shadow-sm">
        <p className="text-sm font-medium text-gray-600 mb-2">Répartition des Utilisateurs</p>
        <div className="flex items-baseline gap-2">
          <h3 className="text-3xl font-bold text-gray-900">{userDistribution}</h3>
          <span className="text-sm text-gray-500">utilisateurs par dépt</span>
        </div>
      </div>
      
      <div className="rounded-lg border border-gray-200 bg-white p-6 shadow-sm">
        <p className="text-sm font-medium text-gray-600 mb-2">Couverture Totale</p>
        <div className="flex items-baseline gap-2">
          <h3 className="text-3xl font-bold text-gray-900">{totalUsers}</h3>
          <span className="text-sm text-gray-500">utilisateurs total</span>
        </div>
      </div>
    </div>
  )
}

// Departments table component that fetches data
async function DepartmentsTable({ readOnly }: { readOnly: boolean }) {
  const departments = await getDepartments()

  // Transform the data to match the expected interface
  const transformedDepartments: Department[] = departments.map(dept => ({
    id: dept.id,
    name: dept.name,
    created_at: dept.created_at,
    updated_at: dept.updated_at,
  }))

  return <DepartmentsDataTable data={transformedDepartments} readOnly={readOnly} />
}

export default async function DepartmentsPage() {
  // Check user role and redirect if not admin or manager
  const userProfile = await getCurrentUserProfile()

  if (!userProfile) {
    // If no profile found, redirect to login
    redirect('/auth/login')
  }

  if (userProfile.role !== 'admin') {
    // Redirect non-admin/non-manager users to tickets page
    redirect('/dashboard/tickets')
  }

  const isManager = userProfile.role === 'manager'

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">Départements</h1>
          <p className="text-muted-foreground">
            Gérez les départements et la structure de votre organisation
          </p>
        </div>
      </div>


      <Separator className="my-4" />
            {/* Stats Cards with Suspense */}
            {/* <Suspense fallback={<StatsCardsSkeleton />}>
        <DepartmentsStats />
      </Suspense> */}
      {/* Advanced Data Table with Suspense */}
      <Suspense fallback={<DepartmentsTableSkeleton />}>
        <DepartmentsTable readOnly={isManager} />
      </Suspense>
    </div>
  )
} 