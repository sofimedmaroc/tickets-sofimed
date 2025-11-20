import React, { Suspense } from "react"
import { Metadata } from 'next'
import { Button } from "@/components/ui/button"
import { Skeleton } from "@/components/ui/skeleton"
import { Plus, Package, Users, Calendar, Building, FileText, Archive } from "lucide-react"
import { getStockAssignments, getStockStatistics } from './_actions'
import { getStockCategories } from "../_actions"
import { Separator } from "@/components/ui/separator"
import { AssignmentsDataTable } from "./_components/assignments-table"
import Link from "next/link"
import { getCurrentUserProfile } from '@/app/dashboard/_actions'

export const metadata: Metadata = {
  title: 'Assignments',
  description: 'Gestion des attributions d\'équipements'
}

// Loading skeleton for stats cards
function StatsCardsSkeleton() {
  return (
    <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
      {[1, 2, 3, 4].map((i) => (
        <div key={i} className="rounded-xl border bg-card text-card-foreground shadow">
          <div className="p-6 flex flex-row items-center justify-between space-y-0 pb-2">
            <Skeleton className="h-4 w-4" />
            <Skeleton className="h-4 w-4" />
          </div>
          <div className="p-6 pt-0">
            <Skeleton className="h-8 w-16 mb-2" />
            <Skeleton className="h-4 w-24" />
          </div>
        </div>
      ))}
    </div>
  )
}

// Loading skeleton for assignments table
function AssignmentsTableSkeleton() {
  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <Skeleton className="h-10 w-[200px]" />
        <Skeleton className="h-10 w-[150px]" />
      </div>
      <div className="rounded-md border">
        <div className="p-4">
          {[1, 2, 3, 4, 5].map((i) => (
            <div key={i} className="flex items-center space-x-4 py-4">
              <Skeleton className="h-12 w-12 rounded-full" />
              <div className="space-y-2 flex-1">
                <Skeleton className="h-4 w-[200px]" />
                <Skeleton className="h-4 w-[150px]" />
              </div>
              <Skeleton className="h-4 w-[100px]" />
              <Skeleton className="h-4 w-[80px]" />
            </div>
          ))}
        </div>
      </div>
    </div>
  )
}

// Stats component
async function AssignmentStats() {
  const stats = await getStockStatistics()
  
  const assignmentStats = {
    total_assignments: stats.totals?.total_assignments || 0,
    active_assignments: stats.totals?.active_assignments || 0,
    total_models: stats.totals?.total_models || 0,
    total_value: stats.totals?.total_value || 0
  }

  return (
    <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
      <div className="rounded-xl border bg-card text-card-foreground shadow">
        <div className="p-6 flex flex-row items-center justify-between space-y-0 pb-2">
          <h3 className="tracking-tight text-sm font-medium">Total des Attributions</h3>
          <Package className="h-4 w-4 text-muted-foreground" />
        </div>
        <div className="p-6 pt-0">
          <div className="text-2xl font-bold">{assignmentStats.total_assignments}</div>
          <p className="text-xs text-muted-foreground">
            Attributions totales
          </p>
        </div>
      </div>
      
      <div className="rounded-xl border bg-card text-card-foreground shadow">
        <div className="p-6 flex flex-row items-center justify-between space-y-0 pb-2">
          <h3 className="tracking-tight text-sm font-medium">Attributions Actives</h3>
          <Users className="h-4 w-4 text-muted-foreground" />
        </div>
        <div className="p-6 pt-0">
          <div className="text-2xl font-bold">{assignmentStats.active_assignments}</div>
          <p className="text-xs text-muted-foreground">
            Actuellement attribuées
          </p>
        </div>
      </div>
      
      <div className="rounded-xl border bg-card text-card-foreground shadow">
        <div className="p-6 flex flex-row items-center justify-between space-y-0 pb-2">
          <h3 className="tracking-tight text-sm font-medium">Modèles de Stock</h3>
          <Building className="h-4 w-4 text-muted-foreground" />
        </div>
        <div className="p-6 pt-0">
          <div className="text-2xl font-bold">{assignmentStats.total_models}</div>
          <p className="text-xs text-muted-foreground">
            Modèles disponibles
          </p>
        </div>
      </div>
      
      <div className="rounded-xl border bg-card text-card-foreground shadow">
        <div className="p-6 flex flex-row items-center justify-between space-y-0 pb-2">
          <h3 className="tracking-tight text-sm font-medium">Valeur Totale</h3>
          <Calendar className="h-4 w-4 text-muted-foreground" />
        </div>
        <div className="p-6 pt-0">
          <div className="text-2xl font-bold">€{assignmentStats.total_value.toLocaleString()}</div>
          <p className="text-xs text-muted-foreground">
            Valeur des articles attribués
          </p>
        </div>
      </div>
    </div>
  )
}

// Assignments table component
async function AssignmentsTable({ initialCategoryId, userRole }: { initialCategoryId?: string, userRole?: string }) {
  const assignments = await getStockAssignments()
  // console.log('asignmensts' , assignments)
  // if (assignments.length === 0) {
  //   return (
  //     <div className="flex flex-col items-center justify-center space-y-4 py-12">
  //       <Package className="h-12 w-12 text-muted-foreground" />
  //       <div className="text-center">
  //         <h3 className="text-lg font-semibold">No assignments found</h3>
  //         <p className="text-sm text-muted-foreground">
  //           Start by creating your first stock assignment.
  //         </p>
  //       </div>
  //     </div>
  //   )
  // }

  return <AssignmentsDataTable data={assignments} initialCategoryId={initialCategoryId} userRole={userRole} />
}

export default async function AssignmentsPage({ 
  searchParams 
}: { 
  searchParams: Promise<{ category?: string }> 
}) {
  const resolvedSearchParams = await searchParams
  const initialCategoryId = resolvedSearchParams.category
  const userProfile = await getCurrentUserProfile()
  const userRole = userProfile?.role || null

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">Attributions de Stock</h1>
          <p className="text-muted-foreground">
            Gérer les attributions d'équipements aux utilisateurs
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Link href="/dashboard/stock/assignments/archived">
            <Button variant="outline" size="sm">
              <Archive className="h-4 w-4 mr-2" />
              Stock Archivé
            </Button>
          </Link>
          <Link href="/dashboard/stock/assignments/reports">
            <Button variant="outline" size="sm">
              <FileText className="h-4 w-4 mr-2" />
              Voir les Rapports
            </Button>
          </Link>
        </div>
      </div>

      <Separator className="my-4" />
      
      {/* Stats Cards with Suspense */}
      {/* <Suspense fallback={<StatsCardsSkeleton />}>
        <AssignmentStats />
      </Suspense>
      */}
      {/* Assignments Table with Suspense */}
      <Suspense fallback={<AssignmentsTableSkeleton />}>
        <AssignmentsTable initialCategoryId={initialCategoryId} userRole={userRole} />
      </Suspense>
    </div>
  )
}