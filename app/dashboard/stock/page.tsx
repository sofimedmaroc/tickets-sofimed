import React, { Suspense } from "react"
import { Metadata } from "next"
import Link from "next/link"
import {
  Package,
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
  Search,
  CheckCircle2,
  AlertTriangle,
  AlertCircle,
  Wrench,
  BarChart3,
  History,
  Plus,
  Download,
  Eye,
  Pencil,
  MoreHorizontal,
  ChevronRight,
  ArrowUpRight,
  type LucideIcon,
} from "lucide-react"
import { Skeleton } from "@/components/ui/skeleton"
import { getStockStatistics } from "./_actions"
import { getStockCategoriesWithStats } from "./categories/_actions"
import { getEquipmentReportsStatistics } from "./assignments/_actions"

export const metadata: Metadata = {
  title: "Stock",
  description: "Gestion du stock et des équipements",
}

/* ------------------------------------------------------------------ */
/* Helpers                                                             */
/* ------------------------------------------------------------------ */

type CategoryStat = {
  id: string | number
  name: string
  model_count?: number
  assigned_count?: number
}

/** Seuil (en nombre de modèles) en dessous duquel une catégorie est en "stock faible". */
const LOW_STOCK_THRESHOLD = 5

const DONUT_COLORS = ["#3b82f6", "#06b6d4", "#8b5cf6", "#f59e0b", "#94a3b8", "#10b981", "#f43f5e"]

function getCategoryIcon(name: string): LucideIcon {
  const key = name.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase()
  const rules: [RegExp, LucideIcon][] = [
    [/imprimant/, Printer],
    [/telephone fixe|fixe/, Phone],
    [/ordinateur portable|laptop/, Laptop],
    [/ordinateur de bureau|ecran|moniteur/, Monitor],
    [/unite centrale|serveur|reseau|switch/, Cpu],
    [/portable|smartphone|mobile/, Smartphone],
    [/accessoire|souris|clavier|peripherique/, Mouse],
    [/materiel de bureau|bureau/, Briefcase],
  ]
  return rules.find(([pattern]) => pattern.test(key))?.[1] ?? Package
}

function plural(n: number, word: string) {
  return `${word}${n > 1 ? "s" : ""}`
}

async function loadStockData() {
  const [categories, stats, reportsStats] = await Promise.all([
    getStockCategoriesWithStats(),
    getStockStatistics(),
    getEquipmentReportsStatistics(),
  ])

  const cats = categories as CategoryStat[]
  const totalModels = (stats.totals as { total_models?: number } | undefined)?.total_models ?? 0
  const totalAssignments = cats.reduce((sum, c) => sum + (c.assigned_count ?? 0), 0)
  const totalReports = reportsStats.total_reports ?? 0
  const lowStock = cats.filter((c) => (c.model_count ?? 0) <= LOW_STOCK_THRESHOLD)

  return { cats, totalModels, totalAssignments, totalReports, lowStock }
}

/* ------------------------------------------------------------------ */
/* Skeleton                                                            */
/* ------------------------------------------------------------------ */

function DashboardSkeleton() {
  return (
    <div className="space-y-5">
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {Array.from({ length: 4 }).map((_, i) => (
          <div key={i} className="flex items-center gap-4 rounded-2xl border border-slate-200/80 bg-white p-5 shadow-sm">
            <Skeleton className="size-12 rounded-xl" />
            <div className="space-y-2">
              <Skeleton className="h-7 w-16" />
              <Skeleton className="h-4 w-32" />
            </div>
          </div>
        ))}
      </div>
      <div className="grid gap-5 xl:grid-cols-3">
        {Array.from({ length: 3 }).map((_, i) => (
          <div key={i} className="rounded-2xl bg-white p-5 shadow-sm ring-1 ring-slate-200/70">
            <Skeleton className="mb-6 h-5 w-48" />
            <Skeleton className="h-52 w-full rounded-xl" />
          </div>
        ))}
      </div>
      <div className="rounded-2xl bg-white p-5 shadow-sm ring-1 ring-slate-200/70">
        <Skeleton className="mb-4 h-5 w-40" />
        {Array.from({ length: 5 }).map((_, i) => (
          <Skeleton key={i} className="mb-3 h-10 w-full" />
        ))}
      </div>
    </div>
  )
}

/* ------------------------------------------------------------------ */
/* KPI cards                                                           */
/* ------------------------------------------------------------------ */

function KpiCard({
  value,
  label,
  icon: Icon,
  circle,
  href,
}: {
  value: number
  label: string
  icon: LucideIcon
  circle: string
  href: string
}) {
  return (
    <Link
      href={href}
      className="group relative flex items-center gap-4 overflow-hidden rounded-2xl border border-slate-200/80 bg-white p-5 shadow-sm transition-all duration-200 hover:-translate-y-0.5 hover:border-blue-200 hover:shadow-lg hover:shadow-slate-200/50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600"
    >
      <div className={`grid size-12 shrink-0 place-items-center rounded-xl text-white shadow-sm ${circle}`}>
        <Icon className="size-6" strokeWidth={1.9} />
      </div>
      <div className="min-w-0 flex-1">
        <div className="text-2xl font-bold tracking-tight text-slate-900 tabular-nums">{value}</div>
        <div className="mt-1 text-sm font-medium leading-snug text-slate-500">{label}</div>
      </div>
      <ArrowUpRight className="size-4 shrink-0 self-start text-slate-300 transition-colors group-hover:text-blue-600" />
    </Link>
  )
}

/* ------------------------------------------------------------------ */
/* Donut chart (CSS conic-gradient, sans librairie)                    */
/* ------------------------------------------------------------------ */

function CategoryDonut({ cats, total }: { cats: CategoryStat[]; total: number }) {
  const sum = cats.reduce((s, c) => s + (c.model_count ?? 0), 0)
  let acc = 0
  const stops = cats.map((c, i) => {
    const start = sum ? (acc / sum) * 360 : 0
    acc += c.model_count ?? 0
    const end = sum ? (acc / sum) * 360 : 0
    return `${DONUT_COLORS[i % DONUT_COLORS.length]} ${start}deg ${end}deg`
  })
  const gradient = sum ? `conic-gradient(${stops.join(", ")})` : "conic-gradient(#e2e8f0 0deg 360deg)"

  return (
    <section className="min-w-0 rounded-2xl border border-slate-200/80 bg-white p-5 shadow-sm sm:p-6">
      <div className="mb-6 flex items-start gap-3">
        <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-blue-50 text-blue-600">
          <BarChart3 className="size-5" strokeWidth={2} />
        </span>
        <div>
          <h2 className="text-base font-bold text-slate-900">État du stock par catégorie</h2>
          <p className="mt-0.5 text-xs text-slate-500">Répartition des modèles référencés</p>
        </div>
      </div>

      <div className="flex flex-col items-center gap-6 sm:flex-row xl:flex-col 2xl:flex-row">
        <div className="relative size-44 shrink-0 rounded-full" style={{ background: gradient }}>
          <div className="absolute inset-7 grid place-items-center rounded-full bg-white ring-1 ring-slate-100">
            <div className="text-center">
              <div className="text-3xl font-bold text-slate-900 tabular-nums">{total}</div>
              <div className="text-xs font-medium text-slate-500">Au total</div>
            </div>
          </div>
        </div>

        <ul className="w-full min-w-0 space-y-3">
          {cats.length === 0 && <li className="text-sm text-slate-500">Aucune catégorie.</li>}
          {cats.map((c, i) => {
            const count = c.model_count ?? 0
            const pct = sum ? Math.round((count / sum) * 100) : 0
            return (
              <li key={c.id} className="flex items-center gap-2.5 text-sm">
                <span
                  className="size-2.5 shrink-0 rounded-full"
                  style={{ background: DONUT_COLORS[i % DONUT_COLORS.length] }}
                />
                <span className="flex-1 truncate text-slate-700">{c.name}</span>
                <span className="font-semibold text-slate-900 tabular-nums">{count}</span>
                <span className="w-10 text-right text-slate-500 tabular-nums">({pct}%)</span>
              </li>
            )
          })}
        </ul>
      </div>
    </section>
  )
}

/* ------------------------------------------------------------------ */
/* Accès rapides (remplace "Mouvements récents" tant qu'aucune         */
/* source de mouvements n'existe dans les actions)                     */
/* ------------------------------------------------------------------ */

function QuickAccess({
  totalModels,
  catCount,
  totalAssignments,
  totalReports,
}: {
  totalModels: number
  catCount: number
  totalAssignments: number
  totalReports: number
}) {
  const items = [
    { title: "Modèles de stock", sub: `${totalModels} ${plural(totalModels, "modèle")} référencé${totalModels > 1 ? "s" : ""}`, icon: Package, href: "/dashboard/stock/models", tone: "bg-blue-100 text-blue-600" },
    { title: "Catégories", sub: `${catCount} ${plural(catCount, "catégorie")}`, icon: Tag, href: "/dashboard/stock/categories", tone: "bg-violet-100 text-violet-600" },
    { title: "Attributions", sub: `${totalAssignments} ${plural(totalAssignments, "équipement")} affecté${totalAssignments > 1 ? "s" : ""}`, icon: ClipboardList, href: "/dashboard/stock/assignments", tone: "bg-emerald-100 text-emerald-600" },
    { title: "Rapports d'incidents", sub: `${totalReports} ${plural(totalReports, "signalement")}`, icon: FileText, href: "/dashboard/stock/assignments/reports", tone: "bg-amber-100 text-amber-600" },
  ]

  return (
    <section className="min-w-0 rounded-2xl border border-slate-200/80 bg-white p-5 shadow-sm sm:p-6">
      <div className="mb-4 flex items-start justify-between gap-2">
        <div className="flex items-start gap-3">
          <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-indigo-50 text-indigo-600">
            <History className="size-5" strokeWidth={2} />
          </span>
          <div>
            <h2 className="text-base font-bold text-slate-900">Accès rapides</h2>
            <p className="mt-0.5 text-xs text-slate-500">Vos espaces de gestion</p>
          </div>
        </div>
        <Link href="/dashboard/stock/assignments" className="flex shrink-0 items-center gap-1 pt-1 text-xs font-semibold text-blue-600 hover:text-blue-700">
          Voir tout <ArrowRight className="size-4" />
        </Link>
      </div>

      <ul className="divide-y divide-slate-100">
        {items.map((it) => {
          const Icon = it.icon
          return (
            <li key={it.href}>
              <Link href={it.href} className="group flex items-center gap-3 rounded-lg py-3.5 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600">
                <span className={`grid size-10 shrink-0 place-items-center rounded-xl ${it.tone}`}>
                  <Icon className="size-4" strokeWidth={2.25} />
                </span>
                <div className="min-w-0 flex-1">
                  <p className="text-sm font-semibold text-slate-900 transition-colors group-hover:text-blue-700">{it.title}</p>
                  <p className="mt-0.5 text-xs text-slate-500">{it.sub}</p>
                </div>
                <ChevronRight className="size-4 text-slate-400 transition-transform group-hover:translate-x-0.5" />
              </Link>
            </li>
          )
        })}
      </ul>
    </section>
  )
}

/* ------------------------------------------------------------------ */
/* Alertes                                                             */
/* ------------------------------------------------------------------ */

function AlertsPanel({ lowStock, totalReports }: { lowStock: CategoryStat[]; totalReports: number }) {
  const alerts = [
    ...lowStock.slice(0, 3).map((c) => ({
      key: `low-${c.id}`,
      title: `Stock faible : ${c.name}`,
      sub: `(${c.model_count ?? 0} ${plural(c.model_count ?? 0, "modèle")} restant${(c.model_count ?? 0) > 1 ? "s" : ""})`,
      icon: getCategoryIcon(c.name),
      href: `/dashboard/stock/models?category=${c.id}`,
      danger: true,
    })),
    ...(totalReports > 0
      ? [{
          key: "reports",
          title: "Incidents matériel signalés",
          sub: `(${totalReports} ${plural(totalReports, "rapport")})`,
          icon: Wrench,
          href: "/dashboard/stock/assignments/reports",
          danger: false,
        }]
      : []),
  ]

  return (
    <section className="flex min-w-0 flex-col rounded-2xl border border-rose-100 bg-gradient-to-b from-rose-50/80 via-white to-white p-5 shadow-sm sm:p-6">
      <div className="mb-4 flex items-start justify-between gap-2">
        <div className="flex items-start gap-3">
          <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-rose-100 text-rose-600">
            <AlertCircle className="size-5" strokeWidth={2} />
          </span>
          <div>
            <h2 className="text-base font-bold text-slate-900">Alertes &amp; Notifications</h2>
            <p className="mt-0.5 text-xs text-slate-500">Points nécessitant votre attention</p>
          </div>
        </div>
        <span className="grid size-7 shrink-0 place-items-center rounded-full bg-rose-100 text-xs font-bold text-rose-700 tabular-nums">
          {alerts.length}
        </span>
      </div>

      <ul className="flex-1 divide-y divide-red-100/70">
        {alerts.length === 0 && (
          <li className="flex items-center gap-2 py-6 text-sm text-slate-500">
            <CheckCircle2 className="size-4 text-emerald-500" /> Aucune alerte pour le moment.
          </li>
        )}
        {alerts.map((a) => {
          const Icon = a.icon
          return (
            <li key={a.key}>
              <Link href={a.href} className="group flex items-center gap-3 rounded-lg py-3.5 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600">
                <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-white text-slate-600 ring-1 ring-rose-100">
                  <Icon className="size-5" strokeWidth={1.75} />
                </span>
                <div className="min-w-0 flex-1">
                  <p className="text-sm font-semibold text-slate-900 transition-colors group-hover:text-blue-700">{a.title}</p>
                  <p className={`mt-0.5 text-xs ${a.danger ? "text-rose-600" : "text-slate-500"}`}>{a.sub}</p>
                </div>
                <ChevronRight className="size-4 text-slate-500 transition-transform group-hover:translate-x-0.5" />
              </Link>
            </li>
          )
        })}
      </ul>

      <Link
        href="/dashboard/stock/assignments/reports"
        className="mt-4 flex items-center justify-center gap-1.5 rounded-xl border border-rose-200 bg-white px-3 py-2.5 text-sm font-semibold text-rose-700 transition-colors hover:bg-rose-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-rose-600"
      >
        Voir toutes les alertes <ArrowRight className="size-4" />
      </Link>
    </section>
  )
}

/* ------------------------------------------------------------------ */
/* Liste du stock (par catégorie, données réelles)                     */
/* ------------------------------------------------------------------ */

function StatusBadge({ count }: { count: number }) {
  if (count <= LOW_STOCK_THRESHOLD)
    return (
      <span className="inline-flex items-center gap-1.5 rounded-full bg-rose-50 px-2.5 py-1 text-xs font-semibold text-rose-700">
        <AlertTriangle className="size-3.5" /> Stock faible
      </span>
    )
  if (count <= LOW_STOCK_THRESHOLD * 2)
    return (
      <span className="inline-flex items-center gap-1.5 rounded-full bg-amber-50 px-2.5 py-1 text-xs font-semibold text-amber-700">
        <AlertCircle className="size-3.5" /> À surveiller
      </span>
    )
  return (
    <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-50 px-2.5 py-1 text-xs font-semibold text-emerald-700">
      <CheckCircle2 className="size-3.5" /> OK
    </span>
  )
}

function stockPill(count: number) {
  if (count <= LOW_STOCK_THRESHOLD) return "bg-red-100 text-red-700"
  if (count <= LOW_STOCK_THRESHOLD * 2) return "bg-amber-100 text-amber-700"
  return "bg-emerald-100 text-emerald-700"
}

function StockTable({ cats }: { cats: CategoryStat[] }) {
  return (
    <section className="overflow-hidden rounded-2xl border border-slate-200/80 bg-white shadow-sm">
      <div className="flex flex-col gap-4 border-b border-slate-100 p-5 lg:flex-row lg:items-center lg:justify-between sm:p-6">
        <div className="flex items-start gap-3">
          <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-blue-50 text-blue-600">
            <Package className="size-5" strokeWidth={2} />
          </span>
          <div>
            <h2 className="text-base font-bold text-slate-900">Liste du Stock</h2>
            <p className="mt-0.5 text-xs text-slate-500">Vue d&apos;ensemble par catégorie</p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <form action="/dashboard/stock/models" className="relative">
            <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-slate-400" />
            <input
              name="q"
              aria-label="Rechercher un modèle"
              placeholder="Rechercher..."
              className="h-10 w-full rounded-xl border border-slate-200 bg-slate-50/60 pl-9 pr-3 text-sm outline-none transition focus:border-blue-400 focus:bg-white focus:ring-2 focus:ring-blue-100 sm:w-56"
            />
          </form>
          <Link
            href="/dashboard/stock/models"
            className="inline-flex h-10 items-center gap-1.5 rounded-xl bg-blue-600 px-3.5 text-sm font-semibold text-white shadow-sm transition-colors hover:bg-blue-700 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600"
          >
            <Plus className="size-4" /> Ajouter un matériel
          </Link>
          <Link
            href="/dashboard/stock/models"
            className="inline-flex h-10 items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 text-sm font-medium text-slate-700 transition-colors hover:bg-slate-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600"
          >
            <Download className="size-4" /> Exporter
          </Link>
        </div>
      </div>

      <div className="overflow-x-auto">
        <table className="w-full min-w-[720px] text-sm">
          <thead className="bg-slate-50/80 text-left text-xs font-semibold uppercase tracking-wide text-slate-500">
            <tr>
              <th className="px-5 py-3">#</th>
              <th className="px-3 py-3">Catégorie</th>
              <th className="px-3 py-3 text-center">Modèles</th>
              <th className="px-3 py-3 text-center">Attribués</th>
              <th className="px-3 py-3">Statut</th>
              <th className="px-5 py-3 text-right">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {cats.length === 0 && (
              <tr>
                <td colSpan={6} className="px-5 py-10 text-center text-slate-500">
                  Aucun matériel en stock.
                </td>
              </tr>
            )}
            {cats.map((c, i) => {
              const Icon = getCategoryIcon(c.name)
              const count = c.model_count ?? 0
              return (
                <tr key={c.id} className="transition-colors hover:bg-blue-50/30">
                  <td className="px-5 py-3 font-medium text-slate-700 tabular-nums">{i + 1}</td>
                  <td className="px-3 py-3">
                    <div className="flex items-center gap-3">
                      <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-slate-100 text-slate-600">
                        <Icon className="size-5" strokeWidth={1.75} />
                      </span>
                      <span className="font-medium text-slate-900">{c.name}</span>
                    </div>
                  </td>
                  <td className="px-3 py-3 text-center">
                    <span className={`inline-block min-w-12 rounded-lg px-2.5 py-1 text-xs font-semibold tabular-nums ${stockPill(count)}`}>
                      {count}
                    </span>
                  </td>
                  <td className="px-3 py-3 text-center font-medium text-slate-700 tabular-nums">
                    {c.assigned_count ?? 0}
                  </td>
                  <td className="px-3 py-3">
                    <StatusBadge count={count} />
                  </td>
                  <td className="px-5 py-3">
                    <div className="flex items-center justify-end gap-1 text-slate-600">
                      <Link href={`/dashboard/stock/models?category=${c.id}`} aria-label="Voir" className="rounded-md p-1.5 hover:bg-slate-100 hover:text-blue-600">
                        <Eye className="size-4" />
                      </Link>
                      <Link href={`/dashboard/stock/categories`} aria-label="Modifier" className="rounded-md p-1.5 hover:bg-slate-100 hover:text-blue-600">
                        <Pencil className="size-4" />
                      </Link>
                      <Link href={`/dashboard/stock/assignments?category=${c.id}`} aria-label="Attributions" className="rounded-md p-1.5 hover:bg-slate-100 hover:text-blue-600">
                        <MoreHorizontal className="size-4" />
                      </Link>
                    </div>
                  </td>
                </tr>
              )
            })}
          </tbody>
        </table>
      </div>
    </section>
  )
}

/* ------------------------------------------------------------------ */
/* Contenu principal                                                   */
/* ------------------------------------------------------------------ */

async function StockDashboard() {
  const { cats, totalModels, totalAssignments, totalReports, lowStock } = await loadStockData()

  return (
    <div className="space-y-6">
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <KpiCard value={totalModels} label="Équipements en stock" icon={Laptop} circle="bg-blue-600" href="/dashboard/stock/models" />
        <KpiCard value={totalAssignments} label="Matériels affectés" icon={CheckCircle2} circle="bg-emerald-500" href="/dashboard/stock/assignments" />
        <KpiCard value={lowStock.length} label={`${plural(lowStock.length, "Catégorie")} en stock faible`} icon={AlertTriangle} circle="bg-amber-500" href="/dashboard/stock/categories" />
        <KpiCard value={totalReports} label="Rapports d'incidents" icon={Wrench} circle="bg-violet-600" href="/dashboard/stock/assignments/reports" />
      </div>

      <div className="grid gap-5 xl:grid-cols-3">
        <CategoryDonut cats={cats} total={totalModels} />
        <QuickAccess totalModels={totalModels} catCount={cats.length} totalAssignments={totalAssignments} totalReports={totalReports} />
        <AlertsPanel lowStock={lowStock} totalReports={totalReports} />
      </div>

      <StockTable cats={cats} />
    </div>
  )
}

export default function StockPage() {
  return (
    <div className="min-h-full bg-slate-50/70">
      <div className="mx-auto max-w-[1440px] space-y-5 px-4 py-6 sm:px-6 lg:px-8">
        {/* En-tête */}
        <header className="relative overflow-hidden rounded-2xl border border-blue-100 bg-gradient-to-r from-blue-50 via-white to-indigo-50 p-5 shadow-sm sm:p-6">
          <div aria-hidden="true" className="pointer-events-none absolute -right-10 -top-20 size-48 rounded-full bg-blue-200/30 blur-3xl" />
          <div className="relative flex flex-col gap-5 md:flex-row md:items-center md:justify-between">
            <div className="flex items-center gap-4">
              <div className="grid size-14 shrink-0 place-items-center rounded-2xl bg-blue-600 text-white shadow-lg shadow-blue-600/20">
                <Monitor className="size-7" strokeWidth={1.75} />
              </div>
              <div>
                <p className="mb-1 text-xs font-semibold uppercase tracking-wider text-blue-600">Tableau de bord</p>
                <h1 className="text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl">Gestion de Stock</h1>
                <p className="mt-1 text-sm text-slate-600">Matériel Informatique</p>
              </div>
            </div>

            <form action="/dashboard/stock/models" className="relative w-full md:w-80">
              <Search className="pointer-events-none absolute left-3.5 top-1/2 size-4 -translate-y-1/2 text-slate-400" />
              <input
                name="q"
                aria-label="Rechercher un matériel ou un numéro"
                placeholder="Rechercher un matériel, un numéro..."
                className="h-11 w-full rounded-xl border border-slate-200 bg-white/90 pl-10 pr-4 text-sm shadow-sm outline-none transition placeholder:text-slate-400 focus:border-blue-400 focus:bg-white focus:ring-2 focus:ring-blue-100"
              />
            </form>
          </div>
        </header>

        <Suspense fallback={<DashboardSkeleton />}>
          <StockDashboard />
        </Suspense>
      </div>
    </div>
  )
}