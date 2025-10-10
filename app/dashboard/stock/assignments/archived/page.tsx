import React, { Suspense } from "react"
import { Metadata } from 'next'
import { Button } from "@/components/ui/button"
import { Skeleton } from "@/components/ui/skeleton"
import { Archive, ArrowLeft, Package, User, Calendar, Building } from "lucide-react"
import { getArchivedAssignments } from '../_actions'
import { Separator } from "@/components/ui/separator"
import { ArchivedAssignmentsTable as ArchivedTable } from "./_components/archived-assignments-table"
import Link from "next/link"

export const metadata: Metadata = {
  title: 'Stock Archivé',
  description: 'Gestion du stock archivé avec historique complet'
}

// Loading skeleton for archived assignments table
function ArchivedAssignmentsTableSkeleton() {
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

// Stats component for archived assignments
async function ArchivedStats() {
  const archivedAssignments = await getArchivedAssignments()
  
  const stats = {
    total_archived: archivedAssignments.length,
    total_value: archivedAssignments.reduce((sum, assignment) => sum + (assignment.purchase_price || 0), 0),
    by_category: archivedAssignments.reduce((acc, assignment) => {
      const category = assignment.category_name || 'Autre'
      acc[category] = (acc[category] || 0) + 1
      return acc
    }, {} as Record<string, number>),
    by_subsidiary: archivedAssignments.reduce((acc, assignment) => {
      const subsidiary = assignment.subsidiary || 'Autre'
      acc[subsidiary] = (acc[subsidiary] || 0) + 1
      return acc
    }, {} as Record<string, number>)
  }

  return (
    <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
      <div className="rounded-xl border bg-card text-card-foreground shadow">
        <div className="p-6 flex flex-row items-center justify-between space-y-0 pb-2">
          <h3 className="tracking-tight text-sm font-medium">Total Archivé</h3>
          <Archive className="h-4 w-4 text-muted-foreground" />
        </div>
        <div className="p-6 pt-0">
          <div className="text-2xl font-bold">{stats.total_archived}</div>
          <p className="text-xs text-muted-foreground">
            Équipements archivés
          </p>
        </div>
      </div>
      
      <div className="rounded-xl border bg-card text-card-foreground shadow">
        <div className="p-6 flex flex-row items-center justify-between space-y-0 pb-2">
          <h3 className="tracking-tight text-sm font-medium">Valeur Archivée</h3>
          <Package className="h-4 w-4 text-muted-foreground" />
        </div>
        <div className="p-6 pt-0">
          <div className="text-2xl font-bold">
            {new Intl.NumberFormat('fr-FR', {
              style: 'currency',
              currency: 'MAD',
              minimumFractionDigits: 0,
              maximumFractionDigits: 0
            }).format(stats.total_value)}
          </div>
          <p className="text-xs text-muted-foreground">
            Valeur totale archivée
          </p>
        </div>
      </div>
      
      <div className="rounded-xl border bg-card text-card-foreground shadow">
        <div className="p-6 flex flex-row items-center justify-between space-y-0 pb-2">
          <h3 className="tracking-tight text-sm font-medium">Par Catégorie</h3>
          <Building className="h-4 w-4 text-muted-foreground" />
        </div>
        <div className="p-6 pt-0">
          <div className="text-2xl font-bold">{Object.keys(stats.by_category).length}</div>
          <p className="text-xs text-muted-foreground">
            Catégories différentes
          </p>
        </div>
      </div>
      
      <div className="rounded-xl border bg-card text-card-foreground shadow">
        <div className="p-6 flex flex-row items-center justify-between space-y-0 pb-2">
          <h3 className="tracking-tight text-sm font-medium">Par Filiale</h3>
          <User className="h-4 w-4 text-muted-foreground" />
        </div>
        <div className="p-6 pt-0">
          <div className="text-2xl font-bold">{Object.keys(stats.by_subsidiary).length}</div>
          <p className="text-xs text-muted-foreground">
            Filiales différentes
          </p>
        </div>
      </div>
    </div>
  )
}

// Archived assignments table component
async function ArchivedAssignmentsTable() {
  const archivedAssignments = await getArchivedAssignments()

  return <ArchivedTable data={archivedAssignments} />
}

export default async function ArchivedAssignmentsPage() {
  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-4">
          <Link href="/dashboard/stock/assignments">
            <Button variant="outline" size="sm">
              <ArrowLeft className="h-4 w-4 mr-2" />
              Retour
            </Button>
          </Link>
          <div>
            <h1 className="text-3xl font-bold tracking-tight">Stock Archivé</h1>
            <p className="text-muted-foreground">
              Historique complet des équipements archivés avec toutes les informations
            </p>
          </div>
        </div>
      </div>

      <Separator className="my-4" />
      
      {/* Stats Cards with Suspense */}
      <Suspense fallback={<div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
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
      </div>}>
        <ArchivedStats />
      </Suspense>
      
      {/* Archived Assignments Table with Suspense */}
      <Suspense fallback={<ArchivedAssignmentsTableSkeleton />}>
        <ArchivedAssignmentsTable />
      </Suspense>
    </div>
  )
}
