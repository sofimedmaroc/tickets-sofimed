import React, { Suspense } from "react"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import { Skeleton } from "@/components/ui/skeleton"
import { Plus, Building, Users, Image } from "lucide-react"
import { SubsidiariesDataTable, type Subsidiary } from "@/components/subsidiaries-data-table"
import { getSubsidiaries, getSubsidiaryStats } from '@/lib/supabase-server'

// Loading components
function StatsCardsSkeleton() {
  return (
    <div className="grid gap-4 md:grid-cols-3">
      {Array.from({ length: 3 }).map((_, i) => (
        <div key={i} className="rounded-lg border bg-card p-4">
          <div className="flex items-center gap-2">
            <Skeleton className="h-5 w-5" />
            <Skeleton className="h-4 w-[140px]" />
          </div>
          <Skeleton className="h-8 w-[60px] mt-2" />
        </div>
      ))}
    </div>
  )
}

function SubsidiariesTableSkeleton() {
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
                <Skeleton className="h-10 w-10 rounded-lg" />
                <div className="flex-1 space-y-2">
                  <Skeleton className="h-4 w-[200px]" />
                  <Skeleton className="h-3 w-[150px]" />
                </div>
                <Skeleton className="h-6 w-[80px]" />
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
async function SubsidiariesStats() {
  const [subsidiaries, subsidiaryStats] = await Promise.all([
    getSubsidiaries(),
    getSubsidiaryStats()
  ])

  const withLogos = subsidiaries.filter(s => s.image).length
  const totalUsers = subsidiaryStats.reduce((sum, sub) => sum + (sub.user_count || 0), 0)

  return (
    <div className="grid gap-4 md:grid-cols-3">
      <div className="rounded-lg border bg-card p-4">
        <div className="flex items-center gap-2">
          <Building className="h-5 w-5 text-blue-600" />
          <h3 className="text-sm font-medium">Total Subsidiaries</h3>
        </div>
        <p className="text-2xl font-bold mt-2">{subsidiaries.length}</p>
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
          <Image className="h-5 w-5 text-purple-600" />
          <h3 className="text-sm font-medium">With Logos</h3>
        </div>
        <p className="text-2xl font-bold mt-2">{withLogos}</p>
      </div>
    </div>
  )
}

// Subsidiaries table component that fetches data
async function SubsidiariesTable() {
  const subsidiaries = await getSubsidiaries()

  // Transform the data to match the expected interface
  const transformedSubsidiaries: Subsidiary[] = subsidiaries.map(sub => ({
    id: sub.id,
    name: sub.name,
    image: sub.image,
    created_at: sub.created_at,
    updated_at: sub.updated_at,
  }))

  return <SubsidiariesDataTable data={transformedSubsidiaries} />
}

export default async function SubsidiariesPage() {
  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">Subsidiaries</h1>
          <p className="text-muted-foreground">
            Manage your organization's subsidiaries and locations
          </p>
        </div>
      </div>

      {/* Stats Cards with Suspense */}
      <Suspense fallback={<StatsCardsSkeleton />}>
        <SubsidiariesStats />
      </Suspense>

      {/* Advanced Data Table with Suspense */}
      <Suspense fallback={<SubsidiariesTableSkeleton />}>
        <SubsidiariesTable />
      </Suspense>
    </div>
  )
} 