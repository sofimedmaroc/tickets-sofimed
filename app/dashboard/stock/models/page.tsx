import React, { Suspense } from "react"
import { Metadata } from 'next'
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import { Skeleton } from "@/components/ui/skeleton"
import { Plus, Package, Users, DollarSign, Smartphone } from "lucide-react"
import { getStockModels, getStockStatistics } from '../_actions'
import { Separator } from "@/components/ui/separator"
import { StockDataTable } from "../_components/stock-table"
import { getCurrentUserProfile } from '@/app/dashboard/_actions'
import { getSubsidiaries } from '@/lib/supabase-server'

export const metadata: Metadata = {
  title: 'Models',
  description: 'Gestion des modèles d\'équipements'
}

// Loading components
function StatsCardsSkeleton() {
  return (
    <div className="grid gap-4 md:grid-cols-4" suppressHydrationWarning>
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

function StockTableSkeleton() {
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
async function StockStats() {
  const [models, stats] = await Promise.all([
    getStockModels(),
    getStockStatistics()
  ])

  const totalModels = models.length
  const activeModels = models.filter(model => model.is_active)
  const activeModelsCount = activeModels.length
  const activeAssignments = (stats.totals as any)?.active_assignments || 0
  const totalAssignments = (stats.totals as any)?.total_assignments || 0
  
  // Calculate total value of active models
  const totalValueActive = activeModels.reduce((sum, model) => {
    const purchasePrice = model.purchase_price || 0
    return sum + purchasePrice
  }, 0)
  
  return (
    <div className="grid gap-4 md:grid-cols-4" suppressHydrationWarning>
      <div className="rounded-lg border border-gray-200 bg-white p-6 shadow-sm">
        <div className="flex items-center gap-2 mb-2">
          <Package className="h-5 w-5 text-blue-600" />
          <p className="text-sm font-medium text-gray-600">Total des Modèles</p>
        </div>
        <div className="flex items-baseline gap-2">
          <h3 className="text-3xl font-bold text-gray-900">{totalModels}</h3>
          <span className="text-sm text-gray-500">modèles ({activeModelsCount} actifs)</span>
        </div>
      </div>
      
      <div className="rounded-lg border border-gray-200 bg-white p-6 shadow-sm">
        <div className="flex items-center gap-2 mb-2">
          <Users className="h-5 w-5 text-green-600" />
          <p className="text-sm font-medium text-gray-600">Attributions Actives</p>
        </div>
        <div className="flex items-baseline gap-2">
          <h3 className="text-3xl font-bold text-gray-900">{activeAssignments}</h3>
          <span className="text-sm text-gray-500">attribuées</span>
        </div>
      </div>
      
      <div className="rounded-lg border border-gray-200 bg-white p-6 shadow-sm">
        <div className="flex items-center gap-2 mb-2">
          <Smartphone className="h-5 w-5 text-orange-600" />
          <p className="text-sm font-medium text-gray-600">Total des Attributions</p>
        </div>
        <div className="flex items-baseline gap-2">
          <h3 className="text-3xl font-bold text-gray-900">{totalAssignments}</h3>
          <span className="text-sm text-gray-500">total</span>
        </div>
      </div>
      
      <div className="rounded-lg border border-gray-200 bg-white p-6 shadow-sm">
        <div className="flex items-center gap-2 mb-2">
          <DollarSign className="h-5 w-5 text-purple-600" />
          <p className="text-sm font-medium text-gray-600">Valeur Totale (Actifs)</p>
        </div>
        <div className="flex items-baseline gap-2">
          <h3 className="text-3xl font-bold text-gray-900">
            {new Intl.NumberFormat('fr-FR', {
              style: 'currency',
              currency: 'MAD',
              minimumFractionDigits: 0,
              maximumFractionDigits: 0
            }).format(totalValueActive)}
          </h3>
        </div>
      </div>
    </div>
  )
}

// Simple stock table component
async function StockTable({ readOnly }: { readOnly: boolean }) {
  const [models, subsidiaries] = await Promise.all([
    getStockModels(),
    getSubsidiaries(),
  ])
  const subsidiaryNames = subsidiaries
    .map((subsidiary) => subsidiary.name)
    .filter((name): name is string => Boolean(name))
  
  // if (models.length === 0) {
  //   return (
  //     <div className="rounded-lg border border-gray-200 bg-white p-8 text-center">
  //       <Package className="mx-auto h-12 w-12 text-gray-400" />
  //       <h3 className="mt-2 text-sm font-medium text-gray-900">Aucun modèle de stock</h3>
  //       <p className="mt-1 text-sm text-gray-500">
  //         Commencez par créer votre premier modèle de stock.
  //       </p>
  //       <div className="mt-6">
  //         <Button>
  //           <Plus className="mr-2 h-4 w-4" />
  //           Ajouter un Modèle
  //         </Button>
  //       </div>
  //     </div>
  //   )
  // }

  return (
    <StockDataTable
      data={models}
      subsidiaries={subsidiaryNames}
      readOnly={readOnly}
    />
  )
}

export default async function StockModelsPage() {
  const userProfile = await getCurrentUserProfile()
  const isManager = userProfile?.role === 'manager'

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">Modèles de Stock</h1>
          <p className="text-muted-foreground">
            Gérer les téléphones, ordinateurs et autres modèles d'équipements
          </p>
        </div>
      </div>

      <Separator className="my-4" />
      
      {/* Stats Cards with Suspense */}
      <Suspense fallback={<StatsCardsSkeleton />}>
        <StockStats />
      </Suspense>
      
      {/* Stock Table with Suspense */}
      <Suspense fallback={<StockTableSkeleton />}>
        <StockTable readOnly={isManager} />
      </Suspense>
    </div>
  )
}
