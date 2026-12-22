import Link from "next/link"
import {
  AlertTriangle,
  ArrowRight,
  Boxes,
  CheckCircle2,
  ClipboardList,
  History,
  Monitor,
  PackageCheck,
  PackageSearch,
  Users,
  Wrench,
  type LucideIcon,
} from "lucide-react"

import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { getStockOverview } from "@/lib/stock"

export const dynamic = "force-dynamic"

const STATUS_LABELS = {
  unconfirmed: "À confirmer",
  available: "Disponibles",
  assigned: "Attribués",
  maintenance: "Maintenance",
  out_of_service: "Hors service",
  retired: "Réformés",
  lost: "Perdus",
}

function MetricCard({
  label,
  value,
  detail,
  icon: Icon,
  href,
  tone,
}: {
  label: string
  value: number
  detail: string
  icon: LucideIcon
  href: string
  tone: string
}) {
  return (
    <Link
      href={href}
      className="group rounded-2xl border border-slate-200 bg-white p-5 shadow-sm transition hover:-translate-y-0.5 hover:shadow-md"
    >
      <div className="flex items-start justify-between gap-4">
        <span className={`grid size-11 place-items-center rounded-xl ${tone}`}>
          <Icon className="size-5" />
        </span>
        <ArrowRight className="size-4 text-slate-300 transition group-hover:translate-x-0.5 group-hover:text-blue-600" />
      </div>
      <p className="mt-5 text-3xl font-bold tracking-tight text-slate-950">{value}</p>
      <p className="mt-1 font-semibold text-slate-800">{label}</p>
      <p className="mt-1 text-xs leading-5 text-slate-500">{detail}</p>
    </Link>
  )
}
export default async function StockDashboardPage() {
  const overview = await getStockOverview()
  const hasReconciliationGap =
    overview.unresolvedAssignments > 0 ||
    overview.physicalEquipments === 0
  const statusCount = (status: keyof typeof STATUS_LABELS) =>
    overview.statusDistribution.find((item) => item.status === status)?.count ?? 0

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-4 lg:flex-row lg:items-center">
        <div>
          <p className="text-sm font-medium text-blue-600">Parc informatique</p>
          <h1 className="mt-1 text-3xl font-bold tracking-tight text-slate-950">Gestion du stock</h1>
          <p className="mt-2 max-w-2xl text-sm text-slate-500">
            Vue consolidée des modèles, équipements physiques, affectations et mouvements.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button asChild variant="outline">
            <Link href="/dashboard/stock/history"><History className="size-4" /> Historique</Link>
          </Button>
          <Button asChild>
            <Link href="/dashboard/stock/equipments"><Monitor className="size-4" /> Gérer le parc</Link>
          </Button>
        </div>
      </div>

      {hasReconciliationGap && (
        <div className="flex flex-col gap-3 rounded-2xl border border-amber-200 bg-amber-50 p-4 text-amber-950 sm:flex-row sm:items-start">
          <AlertTriangle className="mt-0.5 size-5 shrink-0 text-amber-600" />
          <div className="min-w-0 flex-1">
            <p className="font-semibold">Réconciliation du parc en attente</p>
            <p className="mt-1 text-sm leading-6 text-amber-800">
              {overview.unresolvedAssignments} affectations historiques ne sont pas encore reliées
              à un équipement physique. Les chiffres ci-dessous sont calculés uniquement depuis les
              données confirmées ; aucune valeur de référence n’est injectée artificiellement.
            </p>
          </div>
          <Badge variant="outline" className="w-fit border-amber-300 bg-white text-amber-800">
            {overview.physicalEquipments} équipement{overview.physicalEquipments > 1 ? "s" : ""} enregistré{overview.physicalEquipments > 1 ? "s" : ""}
          </Badge>
        </div>
      )}

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <MetricCard
          label="Modèles actifs"
          value={overview.activeModels}
          detail="Références du catalogue, sans quantité physique."
          icon={Boxes}
          href="/dashboard/stock/models"
          tone="bg-blue-50 text-blue-700"
        />
        <MetricCard
          label="Matériels attribués"
          value={overview.activeAssignments}
          detail={`${overview.unresolvedAssignments} affectations historiques à rapprocher.`}
          icon={Users}
          href="/dashboard/stock/assignments"
          tone="bg-emerald-50 text-emerald-700"
        />
        <MetricCard
          label="Matériels disponibles"
          value={overview.availableEquipments}
          detail="Présence confirmée, fonctionnels et non attribués."
          icon={PackageCheck}
          href="/dashboard/stock/equipments?status=available"
          tone="bg-cyan-50 text-cyan-700"
        />
        <MetricCard
          label="Opérations d’attribution"
          value={overview.attributionOperations}
          detail="Affectations et réaffectations dans stock_movements."
          icon={ClipboardList}
          href="/dashboard/stock/history?type=assignment"
          tone="bg-violet-50 text-violet-700"
        />
      </div>

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <MetricCard label="Équipements physiques" value={overview.physicalEquipments} detail="Lignes réellement enregistrées dans l’inventaire physique." icon={Monitor} href="/dashboard/stock/equipments" tone="bg-indigo-50 text-indigo-700" />
        <MetricCard label="En maintenance" value={statusCount("maintenance")} detail="Équipements physiques déclarés en maintenance." icon={Wrench} href="/dashboard/stock/equipments?status=maintenance" tone="bg-amber-50 text-amber-700" />
        <MetricCard label="Hors service" value={statusCount("out_of_service")} detail="Équipements physiques hors service." icon={AlertTriangle} href="/dashboard/stock/equipments?status=out_of_service" tone="bg-orange-50 text-orange-700" />
        <MetricCard label="Réformés" value={statusCount("retired")} detail="Équipements physiques réformés." icon={PackageSearch} href="/dashboard/stock/equipments?status=retired" tone="bg-slate-100 text-slate-700" />
        <MetricCard label="Affectations historiques à rapprocher" value={overview.unresolvedAssignments} detail="Affectations sans équipement lié; aucune conversion automatique." icon={ClipboardList} href="/dashboard/stock/assignments?state=unresolved" tone="bg-rose-50 text-rose-700" />
      </div>

      <div className="grid gap-5 xl:grid-cols-3">
        <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm xl:col-span-2">
          <div className="flex items-start justify-between gap-4">
            <div>
              <h2 className="font-bold text-slate-950">Parc par catégorie</h2>
              <p className="mt-1 text-sm text-slate-500">Équipements physiques et situation actuelle.</p>
            </div>
            <PackageSearch className="size-5 text-slate-400" />
          </div>
          <div className="mt-5 space-y-4">
            {overview.categoryDistribution.map((category) => {
              const width = overview.physicalEquipments > 0
                ? Math.max(2, Math.round(category.equipmentCount / overview.physicalEquipments * 100))
                : 0
              return (
                <div key={category.categoryId}>
                  <div className="mb-2 flex items-center justify-between gap-3 text-sm">
                    <span className="truncate font-medium text-slate-800">{category.categoryName}</span>
                    <span className="shrink-0 text-slate-500">
                      {category.equipmentCount} · {category.activeCount} attribués · {category.availableCount} disponibles
                    </span>
                  </div>
                  <div className="h-2 overflow-hidden rounded-full bg-slate-100">
                    <div className="h-full rounded-full bg-blue-600" style={{ width: `${width}%` }} />
                  </div>
                </div>
              )
            })}
          </div>
        </section>

        <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
          <div className="flex items-start justify-between">
            <div>
              <h2 className="font-bold text-slate-950">Statut du parc</h2>
              <p className="mt-1 text-sm text-slate-500">Équipements physiques enregistrés dans le parc.</p>
            </div>
            <Wrench className="size-5 text-slate-400" />
          </div>
          <div className="mt-5 space-y-2">
            {overview.statusDistribution.map((item) => (
              <div key={item.status} className="flex items-center justify-between rounded-xl bg-slate-50 px-3 py-2.5">
                <span className="text-sm text-slate-700">{STATUS_LABELS[item.status]}</span>
                <Badge variant="outline" className="bg-white">{item.count}</Badge>
              </div>
            ))}
          </div>
        </section>
      </div>

      <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
        <h2 className="font-bold text-slate-950">Répartition par filiale</h2>
        <p className="mt-1 text-sm text-slate-500">Équipements physiques dont la filiale est renseignée.</p>
        {overview.subsidiaryDistribution.length ? (
          <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {overview.subsidiaryDistribution.map((item) => (
              <div key={item.subsidiaryId} className="flex items-center justify-between rounded-xl bg-slate-50 px-4 py-3">
                <span className="truncate text-sm font-medium text-slate-700">{item.name}</span>
                <Badge variant="outline" className="ml-3 bg-white">{item.count}</Badge>
              </div>
            ))}
          </div>
        ) : <p className="mt-4 text-sm text-slate-500">Aucune filiale disponible dans les données Supabase.</p>}
      </section>

      <section className="grid gap-4 md:grid-cols-3">
        <Link href="/dashboard/stock/models" className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm hover:border-blue-200">
          <Monitor className="size-5 text-blue-600" />
          <h2 className="mt-4 font-bold text-slate-950">Catalogue des modèles</h2>
          <p className="mt-1 text-sm leading-6 text-slate-500">Marques, catégories et compteurs physiques associés.</p>
        </Link>
        <Link href="/dashboard/stock/equipments" className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm hover:border-blue-200">
          <PackageCheck className="size-5 text-emerald-600" />
          <h2 className="mt-4 font-bold text-slate-950">Inventaire physique</h2>
          <p className="mt-1 text-sm leading-6 text-slate-500">Identité, série, localisation, état et affectation active.</p>
        </Link>
        <Link href="/dashboard/stock/assignments" className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm hover:border-blue-200">
          <CheckCircle2 className="size-5 text-violet-600" />
          <h2 className="mt-4 font-bold text-slate-950">Affectations conservées</h2>
          <p className="mt-1 text-sm leading-6 text-slate-500">
            {overview.legacyAssignments} lignes historiques préservées, dont {overview.linkedAssignments} reliées au parc.
          </p>
        </Link>
      </section>
    </div>
  )
}
