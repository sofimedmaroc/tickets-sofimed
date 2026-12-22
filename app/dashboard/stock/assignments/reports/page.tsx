import React, { Suspense } from "react"
import { Metadata } from 'next'
import { Button } from "@/components/ui/button"
import { Skeleton } from "@/components/ui/skeleton"
import { Plus, FileText, Users, Calendar, CheckCircle, XCircle, Clock } from "lucide-react"
import { getEquipmentReports } from '../_actions'
import { Separator } from "@/components/ui/separator"
import { ReportsDataTable } from "./_components/reports-table"

export const metadata: Metadata = {
  title: 'Reports',
  description: 'Rapports d\'équipements et de disposition'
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

// Loading skeleton for reports table
function ReportsTableSkeleton() {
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
async function ReportsStats() {
  const reports = await getEquipmentReports()
  
  const stats = {
    total_reports: reports.length,
    submitted_reports: reports.filter(r => r.report_status === 'submitted').length,
    approved_reports: reports.filter(r => r.report_status === 'approved').length,
    rejected_reports: reports.filter(r => r.report_status === 'rejected').length
  }

  return (
    <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
      <div className="rounded-xl border bg-card text-card-foreground shadow">
        <div className="p-6 flex flex-row items-center justify-between space-y-0 pb-2">
          <h3 className="tracking-tight text-sm font-medium">Total des Rapports</h3>
          <FileText className="h-4 w-4 text-muted-foreground" />
        </div>
        <div className="p-6 pt-0">
          <div className="text-2xl font-bold">{stats.total_reports}</div>
          <p className="text-xs text-muted-foreground">
            Tous les rapports d&apos;équipement
          </p>
        </div>
      </div>
      
      <div className="rounded-xl border bg-card text-card-foreground shadow">
        <div className="p-6 flex flex-row items-center justify-between space-y-0 pb-2">
          <h3 className="tracking-tight text-sm font-medium">Soumis</h3>
          <Clock className="h-4 w-4 text-muted-foreground" />
        </div>
        <div className="p-6 pt-0">
          <div className="text-2xl font-bold">{stats.submitted_reports}</div>
          <p className="text-xs text-muted-foreground">
            En attente de révision
          </p>
        </div>
      </div>
      
      <div className="rounded-xl border bg-card text-card-foreground shadow">
        <div className="p-6 flex flex-row items-center justify-between space-y-0 pb-2">
          <h3 className="tracking-tight text-sm font-medium">Approuvés</h3>
          <CheckCircle className="h-4 w-4 text-muted-foreground" />
        </div>
        <div className="p-6 pt-0">
          <div className="text-2xl font-bold">{stats.approved_reports}</div>
          <p className="text-xs text-muted-foreground">
            Rapports approuvés
          </p>
        </div>
      </div>
      
      <div className="rounded-xl border bg-card text-card-foreground shadow">
        <div className="p-6 flex flex-row items-center justify-between space-y-0 pb-2">
          <h3 className="tracking-tight text-sm font-medium">Rejetés</h3>
          <XCircle className="h-4 w-4 text-muted-foreground" />
        </div>
        <div className="p-6 pt-0">
          <div className="text-2xl font-bold">{stats.rejected_reports}</div>
          <p className="text-xs text-muted-foreground">
            Rapports rejetés
          </p>
        </div>
      </div>
    </div>
  )
}

// Reports table component
async function ReportsTable() {
  const reports = await getEquipmentReports()
  
  if (reports.length === 0) {
    return (
      <div className="rounded-lg border border-gray-200 bg-white p-8 text-center">
        <FileText className="mx-auto h-12 w-12 text-gray-400" />
        <h3 className="mt-2 text-sm font-medium text-gray-900">Aucun rapport d&apos;équipement</h3>
        <p className="mt-1 text-sm text-gray-500">
          Les rapports d&apos;équipement apparaîtront ici lorsqu&apos;ils seront créés.
             </p>
      </div>
    )
  }

  return <ReportsDataTable data={reports} />
}

export default async function ReportsPage() {
  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">Rapports d&apos;Équipement</h1>
          <p className="text-muted-foreground">
            Consulter et gérer les rapports de problèmes d&apos;équipement
          </p>
        </div>
      </div>

      <Separator className="my-4" />
      
      {/* Stats Cards with Suspense */}
      <Suspense fallback={<StatsCardsSkeleton />}>
        <ReportsStats />
      </Suspense>
      
      {/* Reports Table with Suspense */}
      <Suspense fallback={<ReportsTableSkeleton />}>
        <ReportsTable />
      </Suspense>
    </div>
  )
}
