import React, { Suspense } from "react"
import { Metadata } from 'next'
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import { Skeleton } from "@/components/ui/skeleton"
import { Plus, Package, Users, DollarSign, Smartphone, Tag, ClipboardList, ArrowRight, FileText, Monitor, Laptop, Headphones } from "lucide-react"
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

  // Helpers
  const normalize = (name?: string) => (name || '').toLowerCase().normalize('NFD').replace(/\p{Diacritic}/gu, '')

  const totalModels = models.length
  const totals = (stats.totals as any) || {}
  const totalAssignments = totals.total_assignments || 0
  const activeAssignments = totals.active_assignments || 0

  // Group by category name
  const byCategory = models.reduce((acc: Record<string, { total: number; active: number }>, m: any) => {
    const key = normalize(m.category_name)
    if (!acc[key]) acc[key] = { total: 0, active: 0 }
    acc[key].total += 1
    acc[key].active += Number(m.active_assignments || 0)
    return acc
  }, {})

  // Expected categories (slugs)
  const desktopSlug = 'ordinateur de bureau'
  const laptopSlug = 'ordinateur portable'
  const phoneSlug = 'portable'
  const accessoriesSlug = 'accessoires'

  // Resolve counts (robust contains matching)
  const resolveTotals = (slug: string) => Object.entries(byCategory)
    .filter(([k]) => k.includes(slug))
    .reduce((sum, [, v]) => sum + v.total, 0)

  const resolveActive = (slug: string) => Object.entries(byCategory)
    .filter(([k]) => k.includes(slug))
    .reduce((sum, [, v]) => sum + v.active, 0)

  // Stock total per category (number of models in that category)
  const totalDesktop = resolveTotals(desktopSlug)
  const totalLaptop = resolveTotals(laptopSlug)
  const totalPhone = resolveTotals(phoneSlug)
  const totalAccessories = resolveTotals(accessoriesSlug)

  // Assigned counts per category (sum of active assignments for models in that category)
  const assignedPhone = resolveActive(phoneSlug)
  const assignedLaptop = resolveActive(laptopSlug)
  const assignedDesktop = resolveActive(desktopSlug)

  // Redesigned cards
  return (
    <div className="space-y-6">
      {/* Stock total */}
      <div>
        <h3 className="text-sm font-medium text-gray-700 mb-3">Stock total</h3>
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <div className="rounded-lg border bg-white p-5 shadow-sm">
            <div className="flex items-center justify-between mb-2">
              <div className="flex items-center gap-2">
                <Monitor className="h-5 w-5 text-blue-600" />
                <span className="text-sm text-gray-600">Ordinateur de bureau</span>
              </div>
              <Badge variant="secondary" className="rounded-sm">Modèles</Badge>
            </div>
            <div className="text-3xl font-semibold text-gray-900">{totalDesktop}</div>
          </div>

          <div className="rounded-lg border bg-white p-5 shadow-sm">
            <div className="flex items-center justify-between mb-2">
              <div className="flex items-center gap-2">
                <Laptop className="h-5 w-5 text-indigo-600" />
                <span className="text-sm text-gray-600">Ordinateur portable</span>
              </div>
              <Badge variant="secondary" className="rounded-sm">Modèles</Badge>
            </div>
            <div className="text-3xl font-semibold text-gray-900">{totalLaptop}</div>
          </div>

          <div className="rounded-lg border bg-white p-5 shadow-sm">
            <div className="flex items-center justify-between mb-2">
              <div className="flex items-center gap-2">
                <Smartphone className="h-5 w-5 text-orange-600" />
                <span className="text-sm text-gray-600">Téléphone mobile</span>
              </div>
              <Badge variant="secondary" className="rounded-sm">Modèles</Badge>
            </div>
            <div className="text-3xl font-semibold text-gray-900">{totalPhone}</div>
          </div>

          <div className="rounded-lg border bg-white p-5 shadow-sm">
            <div className="flex items-center justify-between mb-2">
              <div className="flex items-center gap-2">
                <Headphones className="h-5 w-5 text-emerald-600" />
                <span className="text-sm text-gray-600">Accessoires</span>
              </div>
              <Badge variant="secondary" className="rounded-sm">Modèles</Badge>
            </div>
            <div className="text-3xl font-semibold text-gray-900">{totalAccessories}</div>
          </div>
        </div>
      </div>

      {/* Stock attribué */}
      <div>
        <h3 className="text-sm font-medium text-gray-700 mb-3">Stock attribué</h3>
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          <div className="rounded-lg border bg-white p-5 shadow-sm">
            <div className="flex items-center gap-2 mb-1">
              <Smartphone className="h-5 w-5 text-orange-600" />
              <span className="text-sm text-gray-600">Téléphones attribués</span>
            </div>
            <div className="text-3xl font-semibold text-gray-900">{assignedPhone}</div>
          </div>

          <div className="rounded-lg border bg-white p-5 shadow-sm">
            <div className="flex items-center gap-2 mb-1">
              <Laptop className="h-5 w-5 text-indigo-600" />
              <span className="text-sm text-gray-600">Ordinateurs portables attribués</span>
            </div>
            <div className="text-3xl font-semibold text-gray-900">{assignedLaptop}</div>
          </div>

          <div className="rounded-lg border bg-white p-5 shadow-sm">
            <div className="flex items-center gap-2 mb-1">
              <Monitor className="h-5 w-5 text-blue-600" />
              <span className="text-sm text-gray-600">Ordinateurs de bureau attribués</span>
            </div>
            <div className="text-3xl font-semibold text-gray-900">{assignedDesktop}</div>
          </div>
        </div>
      </div>

      {/* Global overview */}
      <div className="grid gap-4 md:grid-cols-3">
        <div className="rounded-lg border bg-white p-5 shadow-sm">
          <div className="flex items-center gap-2 mb-1">
            <Package className="h-5 w-5 text-blue-600" />
            <span className="text-sm text-gray-600">Total des modèles</span>
          </div>
          <div className="text-3xl font-semibold text-gray-900">{totalModels}</div>
        </div>
        <div className="rounded-lg border bg-white p-5 shadow-sm">
          <div className="flex items-center gap-2 mb-1">
            <Users className="h-5 w-5 text-green-600" />
            <span className="text-sm text-gray-600">Attributions actives</span>
          </div>
          <div className="text-3xl font-semibold text-gray-900">{activeAssignments}</div>
        </div>
        <div className="rounded-lg border bg-white p-5 shadow-sm">
          <div className="flex items-center gap-2 mb-1">
            <ClipboardList className="h-5 w-5 text-purple-600" />
            <span className="text-sm text-gray-600">Attributions totales</span>
          </div>
          <div className="text-3xl font-semibold text-gray-900">{totalAssignments}</div>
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