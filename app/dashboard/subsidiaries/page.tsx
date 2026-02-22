import React, { Suspense } from "react"
import { Metadata } from 'next'
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import { Skeleton } from "@/components/ui/skeleton"
import { Plus, Building, Users, Image } from "lucide-react"
import { SubsidiariesDataTable, type Subsidiary } from "@/components/subsidiaries-data-table"
import { getSubsidiaries, getSubsidiaryStats } from '@/lib/supabase-server'
import { Separator } from "@/components/ui/separator"
import { getCurrentUserProfile } from '@/app/dashboard/_actions'
import { redirect } from 'next/navigation'

export const metadata: Metadata = {
  title: 'Subsidiaries',
  description: 'Gestion des filiales et succursales'
}

// Loading components
function StatsCardsSkeleton() {
  return (
    <div className="grid gap-4 md:grid-cols-4">
      {Array.from({ length: 4 }).map((_, i) => (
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
  const withoutLogos = subsidiaries.length - withLogos
  const totalUsers = subsidiaryStats.reduce((sum, sub) => sum + (sub.user_count || 0), 0)
  const avgUsersPerSub = subsidiaries.length > 0 ? Math.round(totalUsers / subsidiaries.length) : 0

  // Calculate percentages and ratios
  const totalSubsidiaries = subsidiaries.length
  const logoPercentage = totalSubsidiaries > 0 ? ((withLogos / totalSubsidiaries) * 100).toFixed(1) : '0.0'
  const userDistribution = totalUsers > 0 ? ((totalUsers / Math.max(totalSubsidiaries, 1))).toFixed(1) : '0.0'
  const coveragePercentage = totalSubsidiaries > 0 ? '100.0' : '0.0'
  
  return (
    <div className="grid gap-4 md:grid-cols-4">
      <div className="rounded-lg border border-gray-200 bg-white p-6 shadow-sm">
        <p className="text-sm font-medium text-gray-600 mb-2">Total des Filiales</p>
        <div className="flex items-baseline gap-2">
          <h3 className="text-3xl font-bold text-gray-900">{totalSubsidiaries}</h3>
          <span className="text-sm text-gray-500">localisations</span>
        </div>
      </div>
      
      <div className="rounded-lg border border-gray-200 bg-white p-6 shadow-sm">
        <p className="text-sm font-medium text-gray-600 mb-2">Couverture des Logos</p>
        <div className="flex items-baseline gap-2">
          <h3 className="text-3xl font-bold text-gray-900">{logoPercentage}%</h3>
          <span className="text-sm text-gray-500">sur {totalSubsidiaries} filiales</span>
        </div>
      </div>
      
      <div className="rounded-lg border border-gray-200 bg-white p-6 shadow-sm">
        <p className="text-sm font-medium text-gray-600 mb-2">Répartition des Utilisateurs</p>
        <div className="flex items-baseline gap-2">
          <h3 className="text-3xl font-bold text-gray-900">{userDistribution}</h3>
          <span className="text-sm text-gray-500">utilisateurs par filiale</span>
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

// Subsidiaries table component that fetches data
async function SubsidiariesTable({ readOnly }: { readOnly: boolean }) {
  const subsidiaries = await getSubsidiaries()

  // Transform the data to match the expected interface
  const transformedSubsidiaries: Subsidiary[] = subsidiaries.map(sub => ({
    id: sub.id,
    name: sub.name,
    image: sub.image,
    created_at: sub.created_at,
    updated_at: sub.updated_at,
  }))

  return <SubsidiariesDataTable data={transformedSubsidiaries} readOnly={readOnly} />
}

export default async function SubsidiariesPage() {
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
          <h1 className="text-3xl font-bold tracking-tight">Filiales</h1>
          <p className="text-muted-foreground">
            Gérez les filiales et les localisations de votre organisation
          </p>
        </div>
      </div>


      <Separator className="my-4" />
       {/* Stats Cards with Suspense */}
      {/* <Suspense fallback={<StatsCardsSkeleton />}>
        <SubsidiariesStats />
      </Suspense> */}
      {/* Advanced Data Table with Suspense */}
      <Suspense fallback={<SubsidiariesTableSkeleton />}>
        <SubsidiariesTable readOnly={isManager} />
      </Suspense>
    </div>
  )
} 