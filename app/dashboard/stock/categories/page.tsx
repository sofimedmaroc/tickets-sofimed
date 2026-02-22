import React, { Suspense } from "react"
import { Metadata } from 'next'
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import { Skeleton } from "@/components/ui/skeleton"
import { Plus, Package, Users, DollarSign, Smartphone } from "lucide-react"
import { getStockCategoriesWithStats, getCategoryStatistics } from './_actions'
import { Separator } from "@/components/ui/separator"
import { CategoriesDataTable } from "./_components/categories-table"
import { getCurrentUserProfile } from '@/app/dashboard/_actions'

export const metadata: Metadata = {
  title: 'Categories',
  description: 'Gestion des catégories d\'équipements'
}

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

function CategoriesTableSkeleton() {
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
async function CategoriesStats() {
  const [categories, stats] = await Promise.all([
    getStockCategoriesWithStats(),
    getCategoryStatistics()
  ])

  const totalCategories = categories.length
  const activeCategories = categories.filter(cat => cat.is_active).length
  const totalModels = (stats.totals as any)?.total_models || 0
  const totalValue = (stats.totals as any)?.total_value || 0
  
  return (
    <div className="grid gap-4 md:grid-cols-4">
      <div className="rounded-lg border border-gray-200 bg-white p-6 shadow-sm">
        <div className="flex items-center gap-2 mb-2">
          <Package className="h-5 w-5 text-blue-600" />
          <p className="text-sm font-medium text-gray-600">Total des Catégories</p>
        </div>
        <div className="flex items-baseline gap-2">
          <h3 className="text-3xl font-bold text-gray-900">{totalCategories}</h3>
          <span className="text-sm text-gray-500">catégories</span>
        </div>
      </div>
      
      <div className="rounded-lg border border-gray-200 bg-white p-6 shadow-sm">
        <div className="flex items-center gap-2 mb-2">
          <Users className="h-5 w-5 text-green-600" />
          <p className="text-sm font-medium text-gray-600">Catégories Actives</p>
        </div>
        <div className="flex items-baseline gap-2">
          <h3 className="text-3xl font-bold text-gray-900">{activeCategories}</h3>
          <span className="text-sm text-gray-500">actives</span>
        </div>
      </div>
      
      <div className="rounded-lg border border-gray-200 bg-white p-6 shadow-sm">
        <div className="flex items-center gap-2 mb-2">
          <Smartphone className="h-5 w-5 text-orange-600" />
          <p className="text-sm font-medium text-gray-600">Total des Modèles</p>
        </div>
        <div className="flex items-baseline gap-2">
          <h3 className="text-3xl font-bold text-gray-900">{totalModels}</h3>
          <span className="text-sm text-gray-500">modèles</span>
        </div>
      </div>
      
      <div className="rounded-lg border border-gray-200 bg-white p-6 shadow-sm">
        <div className="flex items-center gap-2 mb-2">
          <DollarSign className="h-5 w-5 text-purple-600" />
          <p className="text-sm font-medium text-gray-600">Valeur Totale</p>
        </div>
        <div className="flex items-baseline gap-2">
          <h3 className="text-3xl font-bold text-gray-900">
            {new Intl.NumberFormat('fr-FR', {
              style: 'currency',
              currency: 'EUR',
              minimumFractionDigits: 0,
              maximumFractionDigits: 0
            }).format(totalValue)}
          </h3>
        </div>
      </div>
    </div>
  )
}

// Categories table component
async function CategoriesTable({ readOnly }: { readOnly: boolean }) {
  const categories = await getStockCategoriesWithStats()

  if (categories.length === 0) {
    return (
      <div className="rounded-lg border border-gray-200 bg-white p-8 text-center">
        <Package className="mx-auto h-12 w-12 text-gray-400" />
        <h3 className="mt-2 text-sm font-medium text-gray-900">Aucune catégorie</h3>
        <p className="mt-1 text-sm text-gray-500">
          Commencez par créer votre première catégorie.
        </p>
        {!readOnly && (
          <div className="mt-6">
            <Button>
              <Plus className="mr-2 h-4 w-4" />
              Ajouter une Catégorie
            </Button>
          </div>
        )}
      </div>
    )
  }

  return (
    <CategoriesDataTable data={categories} readOnly={readOnly} />
  )
}

export default async function CategoriesPage() {
  const userProfile = await getCurrentUserProfile()
  const isManager = userProfile?.role === 'manager'

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">Catégories de Stock</h1>
          <p className="text-muted-foreground">
            Gérer les catégories pour téléphones, ordinateurs et autres équipements
          </p>
        </div>
      </div>

      <Separator className="my-4" />
      
      {/* Stats Cards with Suspense */}
      <Suspense fallback={<StatsCardsSkeleton />}>
        <CategoriesStats />
      </Suspense>
      
      {/* Categories Table with Suspense */}
      <Suspense fallback={<CategoriesTableSkeleton />}>
        <CategoriesTable readOnly={isManager} />
      </Suspense>
    </div>
  )
} 