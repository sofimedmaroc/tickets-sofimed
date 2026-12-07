import React, { Suspense } from "react"
import { Metadata } from "next"
import Link from "next/link"
import {
  Package,
  Users,
  Tag,
  ClipboardList,
  ArrowRight,
  FileText,
  Briefcase,
  Cpu,
  Laptop,
  Monitor,
  Mouse,
  Phone,
  Printer,
  Smartphone,
  type LucideIcon,
} from "lucide-react"
import { Button } from "@/components/ui/button"
import { Skeleton } from "@/components/ui/skeleton"
import { getStockStatistics } from "./_actions"
import { getStockCategoriesWithStats } from "./categories/_actions"
import { getEquipmentReportsStatistics } from "./assignments/_actions"

export const metadata: Metadata = {
  title: "Stock",
  description: "Gestion du stock et des équipements",
}

function getCategoryIcon(name: string): LucideIcon {
  const key = name.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase()
  const rules: [RegExp, LucideIcon][] = [
    [/imprimant/, Printer],
    [/telephone fixe|fixe/, Phone],
    [/ordinateur portable|laptop/, Laptop],
    [/ordinateur de bureau|ecran|moniteur/, Monitor],
    [/unite centrale|serveur/, Cpu],
    [/portable|smartphone|mobile/, Smartphone],
    [/accessoire|souris|clavier/, Mouse],
    [/materiel de bureau|bureau/, Briefcase],
  ]
  return rules.find(([pattern]) => pattern.test(key))?.[1] ?? Package
}

function StatsCardsSkeleton() {
  return (
    <div className="space-y-6">
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {Array.from({ length: 4 }).map((_, i) => (
          <div key={i} className="rounded-xl border border-slate-200/80 bg-white p-4">
            <div className="flex items-center gap-2.5">
              <Skeleton className="h-8 w-8 rounded-lg" />
              <Skeleton className="h-4 w-28" />
            </div>
            <Skeleton className="h-7 w-16 mt-3" />
          </div>
        ))}
      </div>
      <div className="grid gap-4 md:grid-cols-3">
        {Array.from({ length: 3 }).map((_, i) => (
          <div key={i} className="rounded-xl border border-slate-200/80 bg-white p-4">
            <Skeleton className="h-4 w-32 mb-3" />
            <Skeleton className="h-8 w-20" />
          </div>
        ))}
      </div>
    </div>
  )
}

function RouteBlocksSkeleton() {
  return (
    <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
      {Array.from({ length: 4 }).map((_, i) => (
        <div key={i} className="rounded-xl border border-slate-200/80 bg-white p-5">
          <Skeleton className="h-9 w-9 rounded-lg mb-4" />
          <Skeleton className="h-4 w-32 mb-2" />
          <Skeleton className="h-3 w-full mb-4" />
          <Skeleton className="h-8 w-28" />
        </div>
      ))}
    </div>
  )
}

async function StockStats() {
  const [categories, stats] = await Promise.all([
    getStockCategoriesWithStats(),
    getStockStatistics(),
  ])

  const totalModels = (stats.totals as { total_models?: number } | undefined)?.total_models ?? 0
  const totalAssignments = (categories as { assigned_count?: number }[]).reduce(
    (sum, cat) => sum + (cat.assigned_count ?? 0),
    0
  )

  return (
    <div className="space-y-6">
      {/* KPIs globaux */}
      <div className="grid gap-4 md:grid-cols-3">
        {[
          { label: "Total des modèles", value: totalModels, icon: Package, tone: "border-t-blue-500 bg-gradient-to-br from-blue-50/70 to-white", iconTone: "bg-blue-100 text-blue-600" },
          { label: "Attributions actives", value: totalAssignments, icon: Users, tone: "border-t-emerald-500 bg-gradient-to-br from-emerald-50/70 to-white", iconTone: "bg-emerald-100 text-emerald-600" },
          { label: "Catégories actives", value: categories.length, icon: Tag, tone: "border-t-violet-500 bg-gradient-to-br from-violet-50/70 to-white", iconTone: "bg-violet-100 text-violet-600" },
        ].map((kpi) => {
          const KpiIcon = kpi.icon
          return (
            <div key={kpi.label} className={`rounded-xl border border-t-4 border-slate-200/80 p-4 shadow-xs transition-shadow hover:shadow-md ${kpi.tone}`}>
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold uppercase tracking-wider text-slate-600">
                  {kpi.label}
                </span>
                <div className={`flex h-9 w-9 items-center justify-center rounded-lg ${kpi.iconTone}`}>
                  <KpiIcon className="h-4 w-4" strokeWidth={1.75} />
                </div>
              </div>
              <div className="mt-3 text-3xl font-bold tracking-tight text-slate-900 tabular-nums">
                {kpi.value}
              </div>
            </div>
          )
        })}
      </div>

      {/* Catégories */}
      <section className="relative overflow-hidden rounded-2xl border border-white/70 bg-gradient-to-br from-sky-50 via-cyan-50/60 to-indigo-50 p-5 shadow-sm ring-1 ring-sky-100/80 space-y-4">
        <div aria-hidden="true" className="pointer-events-none absolute -right-16 -top-16 size-56 rounded-full bg-sky-200/40 blur-3xl" />
        <div aria-hidden="true" className="pointer-events-none absolute -bottom-20 -left-10 size-56 rounded-full bg-indigo-200/30 blur-3xl" />
        <div className="relative flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <span className="grid size-8 place-items-center rounded-lg bg-white/70 text-sky-600 shadow-xs ring-1 ring-white backdrop-blur">
              <Tag className="h-4 w-4" strokeWidth={1.75} />
            </span>
            <h2 className="text-base font-bold text-slate-900">
              Vue d&apos;ensemble des catégories
            </h2>
          </div>
          <span className="rounded-full bg-white/70 px-2.5 py-1 text-xs font-medium text-sky-700 tabular-nums ring-1 ring-white backdrop-blur">
            {categories.length} catégorie{categories.length > 1 ? "s" : ""}
          </span>
        </div>

        <div className="relative grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {categories.map((category: {
            id: string | number
            name: string
            model_count?: number
            assigned_count?: number
          }, index: number) => {
            const assignedCount = category.assigned_count ?? 0
            const modelCount = category.model_count ?? 0
            const hasAssignments = assignedCount > 0
            const CategoryIcon = getCategoryIcon(category.name)
            const tones = [
              "bg-blue-100 text-blue-600",
              "bg-emerald-100 text-emerald-600",
              "bg-violet-100 text-violet-600",
              "bg-amber-100 text-amber-600",
              "bg-rose-100 text-rose-600",
              "bg-cyan-100 text-cyan-600",
            ]

            const cardBody = (
              <div
                className={`group flex h-full flex-col justify-between rounded-xl border border-white/80 bg-white/60 p-4 shadow-sm ring-1 ring-sky-100/70 backdrop-blur-md transition-all duration-150 ${
                  hasAssignments
                    ? "cursor-pointer hover:-translate-y-0.5 hover:bg-white/80 hover:shadow-md hover:ring-sky-300"
                    : "hover:bg-white/75"
                }`}
              >
                <div className="flex items-start justify-between gap-3">
                  <div className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl shadow-xs ring-1 ring-white/70 ${tones[index % tones.length]}`}>
                    <CategoryIcon className="h-5 w-5" strokeWidth={1.75} />
                  </div>
                  <span className={`rounded-full px-2.5 py-0.5 text-xs font-medium tabular-nums ${hasAssignments ? "bg-blue-50 text-blue-700 ring-1 ring-blue-100" : "bg-slate-100 text-slate-600"}`}>
                    {assignedCount} attribué{assignedCount > 1 ? "s" : ""}
                  </span>
                </div>

                <div className="mt-4">
                  <p className="truncate text-sm font-medium text-slate-900">
                    {category.name}
                  </p>
                  <p className="mt-1 text-xl font-semibold text-slate-900 tabular-nums">
                    {modelCount}{" "}
                    <span className="text-xs font-normal text-slate-500">
                      modèle{modelCount > 1 ? "s" : ""}
                    </span>
                  </p>
                </div>

                {hasAssignments && (
                  <div className="mt-3 flex items-center text-xs font-medium text-blue-600">
                    <span>Voir les attributions</span>
                    <ArrowRight className="ml-1 h-3.5 w-3.5 transition-transform group-hover:translate-x-0.5" />
                  </div>
                )}
              </div>
            )

            return hasAssignments ? (
              <Link
                key={category.id}
                href={`/dashboard/stock/assignments?category=${category.id}`}
                className="block h-full"
              >
                {cardBody}
              </Link>
            ) : (
              <div key={category.id} className="h-full">
                {cardBody}
              </div>
            )
          })}
        </div>
      </section>
    </div>
  )
}

async function StockRouteBlocks() {
  const [categories, stats, reportsStats] = await Promise.all([
    getStockCategoriesWithStats(),
    getStockStatistics(),
    getEquipmentReportsStatistics(),
  ])

  const totalModels = (stats.totals as { total_models?: number } | undefined)?.total_models ?? 0
  const totalAssignments = (categories as { assigned_count?: number }[]).reduce(
    (sum, cat) => sum + (cat.assigned_count ?? 0),
    0
  )
  const totalReports = reportsStats.total_reports ?? 0

  const routes = [
    {
      title: "Modèles de stock",
      description: "Gérer les téléphones, ordinateurs et équipements référencés.",
      icon: Package,
      href: "/dashboard/stock/models",
      stats: `${totalModels} modèles`,
      action: "Voir les modèles",
      iconTone: "bg-blue-100 text-blue-600",
      badgeTone: "bg-blue-50 text-blue-700 border-blue-100",
      hover: "hover:border-blue-300",
    },
    {
      title: "Catégories",
      description: "Structurer les équipements par famille et typologie.",
      icon: Tag,
      href: "/dashboard/stock/categories",
      stats: `${categories.length} catégories`,
      action: "Gérer les catégories",
      iconTone: "bg-violet-100 text-violet-600",
      badgeTone: "bg-violet-50 text-violet-700 border-violet-100",
      hover: "hover:border-violet-300",
    },
    {
      title: "Attributions",
      description: "Suivre les équipements affectés aux utilisateurs et services.",
      icon: ClipboardList,
      href: "/dashboard/stock/assignments",
      stats: `${totalAssignments} attributions`,
      action: "Voir les attributions",
      iconTone: "bg-emerald-100 text-emerald-600",
      badgeTone: "bg-emerald-50 text-emerald-700 border-emerald-100",
      hover: "hover:border-emerald-300",
    },
    {
      title: "Rapports",
      description: "Consulter et traiter les signalements d'incidents matériel.",
      icon: FileText,
      href: "/dashboard/stock/assignments/reports",
      stats: `${totalReports} rapports`,
      action: "Voir les rapports",
      iconTone: "bg-amber-100 text-amber-600",
      badgeTone: "bg-amber-50 text-amber-700 border-amber-100",
      hover: "hover:border-amber-300",
    },
  ]

  return (
    <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
      {routes.map((route) => {
        const Icon = route.icon
        return (
          <Link key={route.href} href={route.href} className="group block">
            <div className={`flex h-full flex-col justify-between rounded-xl border border-slate-200/80 bg-white p-5 shadow-xs transition-all duration-150 hover:-translate-y-0.5 hover:shadow-md ${route.hover}`}>
              <div>
                <div className="flex items-center justify-between gap-2">
                  <div className={`flex h-10 w-10 items-center justify-center rounded-lg ${route.iconTone}`}>
                    <Icon className="h-5 w-5" strokeWidth={1.75} />
                  </div>
                  <span className={`rounded-md border px-2 py-1 text-xs font-semibold tabular-nums ${route.badgeTone}`}>
                    {route.stats}
                  </span>
                </div>

                <h3 className="mt-4 text-sm font-semibold text-slate-900">
                  {route.title}
                </h3>
                <p className="mt-1 text-xs leading-relaxed text-slate-500">
                  {route.description}
                </p>
              </div>

              <div className="mt-5 pt-3 border-t border-slate-100">
                <Button
                  variant="ghost"
                  size="sm"
                  className="h-8 px-0 text-xs font-medium text-slate-700 hover:bg-transparent hover:text-blue-600"
                >
                  {route.action}
                  <ArrowRight className="ml-1.5 h-3.5 w-3.5 transition-transform group-hover:translate-x-0.5" />
                </Button>
              </div>
            </div>
          </Link>
        )
      })}
    </div>
  )
}

export default function StockPage() {
  return (
    <div className="mx-auto max-w-7xl space-y-8 px-4 py-6 sm:px-6 lg:px-8">
      <div className="flex items-center gap-4 rounded-2xl border border-blue-100 bg-gradient-to-r from-blue-50 via-white to-indigo-50 p-5 shadow-xs">
        <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-blue-600 text-white shadow-sm">
          <Package className="h-6 w-6" strokeWidth={1.75} />
        </div>
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">
            Gestion de stock
          </h1>
          <p className="text-sm text-slate-600">
            Téléphones, ordinateurs, attributions et rapports d&apos;équipements
          </p>
        </div>
      </div>

      <Suspense fallback={<StatsCardsSkeleton />}>
        <StockStats />
      </Suspense>

      <section className="space-y-4">
        <div>
          <h2 className="text-base font-semibold text-slate-900">
            Sections de gestion
          </h2>
          <p className="text-xs text-slate-500">
            Accès direct aux modules de modèles, catégories, attributions et rapports
          </p> 
        </div>

        <Suspense fallback={<RouteBlocksSkeleton />}>
          <StockRouteBlocks />
        </Suspense>
      </section>
    </div>
  )
}