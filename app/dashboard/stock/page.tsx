import React, { Suspense } from "react"
import { Metadata } from 'next'
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import { Skeleton } from "@/components/ui/skeleton"
import { Plus, Package, Users, DollarSign, Smartphone, Tag, ClipboardList, ArrowRight, FileText, Monitor, Laptop, Headphones } from "lucide-react"
import { getStockModels, getStockStatistics } from './_actions'
import { getStockCategoriesWithStats, getCategoryStatistics } from './categories/_actions'
import { getEquipmentReportsStatistics } from './assignments/_actions'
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
  const [categories, stats, reportsStats] = await Promise.all([
    getStockCategoriesWithStats(),
    getStockStatistics(),
    getEquipmentReportsStatistics()
  ])

  const totalCategories = categories.length
  const activeCategories = categories.filter(cat => cat.is_active).length
  const totalModels = (stats.totals as any)?.total_models || 0
  const totalValue = (stats.totals as any)?.total_value || 0
  const totalReports = reportsStats.total_reports || 0

  // Map category names to counts for easy lookup
  const categoryCounts = categories.reduce((acc: Record<string, { models: number; assigned: number }>, cat: any) => {
    acc[cat.name] = {
      models: cat.model_count || 0,
      assigned: cat.assigned_count || 0
    }
    return acc
  }, {})

  // Calculate totals
  const totalAssignments = categories.reduce((sum, cat: any) => sum + (cat.assigned_count || 0), 0)
  const activeAssignments = totalAssignments // Same as total since we only count assigned

  // Redesigned cards
  return (
    <div className="space-y-6">
      {/* Categories Overview */}
      <div>
        <h3 className="text-lg font-semibold text-gray-900 mb-4">Vue d'ensemble des catégories</h3>
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {categories.map((category: any) => {
            const hasAssignments = (category.assigned_count || 0) > 0
            const cardContent = (
              <div className={`relative rounded-xl border bg-white p-4 shadow-sm transition-all duration-200 h-40 ${
                hasAssignments 
                  ? 'hover:shadow-lg hover:border-blue-200 cursor-pointer group hover:-translate-y-1' 
                  : 'hover:shadow-md'
              }`}>
                <div className="flex flex-col items-center text-center h-full justify-between">
                  <div className="w-10 h-10 rounded-full bg-gradient-to-br from-blue-50 to-blue-100 flex items-center justify-center">
                    <span className="text-xl">{category.icon || '📦'}</span>
                  </div>
                  <div>
                    <h4 className="font-semibold text-gray-900 text-sm mb-1">{category.name}</h4>
                    <div className="text-2xl font-bold text-blue-600 mb-1">{category.model_count || 0}</div>
                    <div className="text-xs text-gray-500 bg-gray-50 px-2 py-1 rounded-full">
                      {category.assigned_count || 0} attribué{category.assigned_count !== 1 ? 's' : ''}
                    </div>
                  </div>
                </div>
                {hasAssignments && (
                  <div className="absolute bottom-2 left-1/2 transform -translate-x-1/2 text-xs text-blue-600 opacity-0 group-hover:opacity-100 transition-opacity font-medium bg-white px-2 py-1 rounded-full shadow-sm">
                    Cliquer pour voir les attributions →
                  </div>
                )}
              </div>
            )

            return hasAssignments ? (
              <Link key={category.id} href={`/dashboard/stock/assignments?category=${category.id}`}>
                {cardContent}
              </Link>
            ) : (
              <div key={category.id}>
                {cardContent}
              </div>
            )
          })}
        </div>
      </div>

      {/* Global overview */}
      <div className="grid gap-4 md:grid-cols-3">
        <div className="rounded-xl border bg-white p-4 shadow-sm hover:shadow-md transition-all duration-200">
          <div className="flex items-center gap-3 mb-3">
            <div className="w-8 h-8 rounded-lg bg-gradient-to-br from-blue-50 to-blue-100 flex items-center justify-center">
              <Package className="h-4 w-4 text-blue-600" />
            </div>
            <div>
              <h4 className="text-sm font-medium text-gray-600">Total des modèles</h4>
            </div>
          </div>
          <div className="text-3xl font-bold text-gray-900">{totalModels}</div>
        </div>
        
        <div className="rounded-xl border bg-white p-4 shadow-sm hover:shadow-md transition-all duration-200">
          <div className="flex items-center gap-3 mb-3">
            <div className="w-8 h-8 rounded-lg bg-gradient-to-br from-green-50 to-green-100 flex items-center justify-center">
              <Users className="h-4 w-4 text-green-600" />
            </div>
            <div>
              <h4 className="text-sm font-medium text-gray-600">Attributions actives</h4>
            </div>
          </div>
          <div className="text-3xl font-bold text-gray-900">{activeAssignments}</div>
        </div>
        
        <div className="rounded-xl border bg-white p-4 shadow-sm hover:shadow-md transition-all duration-200">
          <div className="flex items-center gap-3 mb-3">
            <div className="w-8 h-8 rounded-lg bg-gradient-to-br from-purple-50 to-purple-100 flex items-center justify-center">
              <ClipboardList className="h-4 w-4 text-purple-600" />
            </div>
            <div>
              <h4 className="text-sm font-medium text-gray-600">Attributions totales</h4>
            </div>
          </div>
          <div className="text-3xl font-bold text-gray-900">{totalAssignments}</div>
        </div>
      </div>
    </div>
  )
}

// Route blocks component
function StockRouteBlocks({ categories, totalModels, totalAssignments, totalReports }: { 
  categories: any[], 
  totalModels: number, 
  totalAssignments: number,
  totalReports: number
}) {
  const routes = [
    {
      title: "Modèles de Stock",
      description: "Gérer les téléphones, ordinateurs et autres modèles d'équipements",
      icon: Package,
      href: "/dashboard/stock/models",
      color: "text-blue-600",
      bgColor: "bg-blue-50",
      stats: `${totalModels} modèles`,
      action: "Voir les Modèles"
    },
    {
      title: "Catégories",
      description: "Organiser les équipements par catégories et types",
      icon: Tag,
      href: "/dashboard/stock/categories",
      color: "text-green-600",
      bgColor: "bg-green-50",
      stats: `${categories.length} catégories`,
      action: "Gérer les Catégories"
    },
    {
      title: "Attributions",
      description: "Suivre les attributions d'équipements aux utilisateurs et départements",
      icon: ClipboardList,
      href: "/dashboard/stock/assignments",
      color: "text-orange-600",
      bgColor: "bg-orange-50",
      stats: `${totalAssignments} attributions`,
      action: "Voir les Attributions"
    },
    {
      title: "Rapports",
      description: "Consulter et gérer les rapports de problèmes d'équipements",
      icon: FileText,
      href: "/dashboard/stock/assignments/reports",
      color: "text-purple-600",
      bgColor: "bg-purple-50",
      stats: `${totalReports} rapports`,
      action: "Voir les Rapports"
    }
  ]

  return (
    <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
      {routes.map((route) => (
        <Link key={route.href} href={route.href}>
          <div className="group rounded-xl border border-gray-200 bg-white p-4 shadow-sm hover:shadow-lg transition-all duration-200 hover:border-gray-300 hover:-translate-y-1 h-48">
            <div className="flex flex-col items-center text-center h-full justify-between">
              <div className={`w-10 h-10 rounded-xl ${route.bgColor} flex items-center justify-center group-hover:scale-110 transition-transform duration-200`}>
                <route.icon className={`h-5 w-5 ${route.color}`} />
              </div>
              <div>
                <h3 className="font-semibold text-gray-900 group-hover:text-gray-700 text-sm mb-2">
                  {route.title}
                </h3>
                <div className="text-xs font-medium text-gray-500 bg-gray-50 px-2 py-1 rounded-full mb-2">
                  {route.stats}
                </div>
              </div>
              <p className="text-xs text-gray-600 line-clamp-2 mb-3">
                {route.description}
              </p>
              <Button 
                variant="outline" 
                size="sm" 
                className="group-hover:bg-gray-50 group-hover:border-gray-300 transition-all duration-200 text-xs"
              >
                {route.action}
                <ArrowRight className="ml-1 h-3 w-3 group-hover:translate-x-1 transition-transform" />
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

  // Fetch data for route blocks
  const [categories, stats, reportsStats] = await Promise.all([
    getStockCategoriesWithStats(),
    getStockStatistics(),
    getEquipmentReportsStatistics()
  ])

  const totalModels = (stats.totals as any)?.total_models || 0
  const totalAssignments = categories.reduce((sum, cat: any) => sum + (cat.assigned_count || 0), 0)
  const totalReports = reportsStats.total_reports || 0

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
      <div className="space-y-6">
        <div className="text-center">
          <h2 className="text-2xl font-bold text-gray-900 mb-3">Sections de Gestion de Stock</h2>
          <p className="text-gray-600 max-w-2xl mx-auto">
            Naviguer vers les différentes sections du système de gestion de stock
          </p>
        </div>
        
        <Suspense fallback={<RouteBlocksSkeleton />}>
          <StockRouteBlocks 
            categories={categories} 
            totalModels={totalModels} 
            totalAssignments={totalAssignments}
            totalReports={totalReports}
          />
        </Suspense>
      </div>
    </div>
  )
} 