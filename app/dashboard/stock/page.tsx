import React, { Suspense } from "react"
import { Metadata } from 'next'
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import { Skeleton } from "@/components/ui/skeleton"
import { Plus, Package, Users, DollarSign, Smartphone, Tag, ClipboardList, ArrowRight, FileText } from "lucide-react"
import { getStockModels, getStockStatistics } from './_actions'
import { Separator } from "@/components/ui/separator"
import Link from "next/link"
import { getCurrentUserProfile } from '@/app/dashboard/_actions'
import { redirect } from 'next/navigation'

export const metadata: Metadata = {
  title: 'Stock',
  description: 'Gestion du stock et des équipements'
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

function RouteBlocksSkeleton() {
  return (
    <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-3">
      {Array.from({ length: 3 }).map((_, i) => (
        <div key={i} className="rounded-lg border bg-card p-6">
          <div className="flex items-center gap-3 mb-4">
            <Skeleton className="h-8 w-8 rounded-full" />
            <div className="space-y-2">
              <Skeleton className="h-5 w-[120px]" />
              <Skeleton className="h-4 w-[80px]" />
            </div>
          </div>
          <Skeleton className="h-4 w-full mb-2" />
          <Skeleton className="h-4 w-3/4 mb-4" />
          <Skeleton className="h-9 w-[120px]" />
        </div>
      ))}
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
  const activeAssignments = (stats.totals as any)?.active_assignments || 0
  const totalAssignments = (stats.totals as any)?.total_assignments || 0
  const totalValue = (stats.totals as any)?.purchase_price || 0 
  
  
  return (
    <div className="grid gap-4 md:grid-cols-4">
      <div className="rounded-lg border border-gray-200 bg-white p-6 shadow-sm">
        <div className="flex items-center gap-2 mb-2">
          <Package className="h-5 w-5 text-blue-600" />
          <p className="text-sm font-medium text-gray-600">Total des Modèles</p>
        </div>
        <div className="flex items-baseline gap-2">
          <h3 className="text-3xl font-bold text-gray-900">{totalModels}</h3>
          <span className="text-sm text-gray-500">modèles</span>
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
          <p className="text-sm font-medium text-gray-600">Valeur Totale</p>
        </div>
        <div className="flex items-baseline gap-2">
          <h3 className="text-3xl font-bold text-gray-900">
            {new Intl.NumberFormat('fr-FR', {
              style: 'currency',
              currency: 'MAD',
              minimumFractionDigits: 0,
              maximumFractionDigits: 0
            }).format(totalValue)}
          </h3>
        </div>
      </div>
    </div>
  )
}

// Route blocks component
function StockRouteBlocks() {
  const routes = [
    {
      title: "Modèles de Stock",
      description: "Gérer les téléphones, ordinateurs et autres modèles d'équipements",
      icon: Package,
      href: "/dashboard/stock/models",
      color: "text-blue-600",
      bgColor: "bg-blue-50",
      stats: "6 modèles",
      action: "Voir les Modèles"
    },
    {
      title: "Catégories",
      description: "Organiser les équipements par catégories et types",
      icon: Tag,
      href: "/dashboard/stock/categories",
      color: "text-green-600",
      bgColor: "bg-green-50",
      stats: "4 catégories",
      action: "Gérer les Catégories"
    },
    {
      title: "Attributions",
      description: "Suivre les attributions d'équipements aux utilisateurs et départements",
      icon: ClipboardList,
      href: "/dashboard/stock/assignments",
      color: "text-orange-600",
      bgColor: "bg-orange-50",
      stats: "12 attributions",
      action: "Voir les Attributions"
    },
    {
      title: "Rapports",
      description: "Consulter et gérer les rapports de problèmes d'équipements",
      icon: FileText,
      href: "/dashboard/stock/assignments/reports",
      color: "text-purple-600",
      bgColor: "bg-purple-50",
      stats: "5 rapports",
      action: "Voir les Rapports"
    }
  ]

  return (
    <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-3">
      {routes.map((route) => (
        <Link key={route.href} href={route.href}>
          <div className="group rounded-lg border border-gray-200 bg-white p-6 shadow-sm hover:shadow-md transition-all duration-200 hover:border-gray-300">
            <div className="flex items-center gap-3 mb-4">
              <div className={`p-2 rounded-lg ${route.bgColor}`}>
                <route.icon className={`h-6 w-6 ${route.color}`} />
              </div>
              <div>
                <h3 className="font-semibold text-gray-900 group-hover:text-gray-700">
                  {route.title}
                </h3>
                <p className="text-sm text-gray-500">{route.stats}</p>
              </div>
            </div>
            
            <p className="text-sm text-gray-600 mb-4 line-clamp-2">
              {route.description}
            </p>
            
            <div className="flex items-center justify-between">
              <Button 
                variant="outline" 
                size="sm" 
                className="group-hover:bg-gray-50"
              >
                {route.action}
                <ArrowRight className="ml-2 h-4 w-4 group-hover:translate-x-1 transition-transform" />
              </Button>
            </div>
          </div>
        </Link>
      ))}
    </div>
  )
}

export default async function StockPage() {
  // Check user role and redirect if not admin
  const userProfile = await getCurrentUserProfile()
  
  if (!userProfile) {
    // If no profile found, redirect to login
    redirect('/auth/login')
  }
  
  if (userProfile.role !== 'admin') {
    // Redirect non-admin users to tickets page
    redirect('/dashboard/tickets')
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">Gestion de Stock</h1>
          <p className="text-muted-foreground">
            Gérer les téléphones, ordinateurs et autres équipements
          </p>
        </div>
      </div>

      <Separator className="my-4" />
      
      {/* Stats Cards with Suspense */}
      <Suspense fallback={<StatsCardsSkeleton />}>
        <StockStats />
      </Suspense>
      
      {/* Route Blocks */}
      <div className="space-y-4">
        <div>
          <h2 className="text-xl font-semibold text-gray-900 mb-4">Sections de Gestion de Stock</h2>
          <p className="text-gray-600 mb-6">
            Naviguer vers les différentes sections du système de gestion de stock
          </p>
        </div>
        
        <Suspense fallback={<RouteBlocksSkeleton />}>
          <StockRouteBlocks />
        </Suspense>
      </div>
    </div>
  )
} 