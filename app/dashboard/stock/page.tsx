import Link from "next/link"
import {
  Archive,
  ArrowLeftRight,
  ArrowUpRight,
  Building2,
  ChartColumnBig,
  CircleCheck,
  CircleHelp,
  Gauge,
  History,
  Laptop,
  Layers,
  MonitorSmartphone,
  PackageCheck,
  PowerOff,
  SearchX,
  Settings2,
  TriangleAlert,
  Unlink,
  UserCheck,
  Warehouse,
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

const STATUS_STYLES: Record<keyof typeof STATUS_LABELS, { icon: LucideIcon; color: string }> = {
  unconfirmed: { icon: CircleHelp, color: "text-slate-500" },
  available: { icon: CircleCheck, color: "text-emerald-600" },
  assigned: { icon: UserCheck, color: "text-blue-600" },
  maintenance: { icon: Wrench, color: "text-amber-600" },
  out_of_service: { icon: PowerOff, color: "text-orange-600" },
  retired: { icon: Archive, color: "text-slate-500" },
  lost: { icon: SearchX, color: "text-rose-600" },
}

const CARD = "rounded-xl border border-slate-200 bg-white"
const INTERACTIVE =
  "group transition-colors hover:border-blue-300 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 focus-visible:ring-offset-2"

function IconTile({ icon: Icon, tone }: { icon: LucideIcon; tone: string }) {
  return (
    <span className={`grid size-10 shrink-0 place-items-center rounded-lg ring-1 ring-inset ${tone}`}>
      <Icon className="size-5" strokeWidth={1.75} aria-hidden />
    </span>
  )
}

type MetricProps = {
  label: string
  value: number
  detail: string
  icon: LucideIcon
  href: string
  tone: string
}

function MetricCard({ label, value, detail, icon, href, tone }: MetricProps) {
  return (
    <Link href={href} className={`${CARD} ${INTERACTIVE} flex flex-col p-5`}>
      <div className="flex items-center gap-3">
        <IconTile icon={icon} tone={tone} />
        <p className="flex-1 text-sm font-medium text-slate-700">{label}</p>
        <ArrowUpRight className="size-4 shrink-0 text-slate-300 group-hover:text-blue-600" aria-hidden />
      </div>
      <p className="mt-4 text-3xl font-semibold tabular-nums tracking-tight text-slate-950">{value}</p>
      <p className="mt-1 text-xs leading-5 text-slate-500">{detail}</p>
    </Link>
  )
}

function SectionHeader({ icon: Icon, title, detail }: { icon: LucideIcon; title: string; detail: string }) {
  return (
    <div className="flex items-start gap-3 border-b border-slate-100 px-5 py-4">
      <Icon className="mt-0.5 size-5 shrink-0 text-slate-400" strokeWidth={1.75} aria-hidden />
      <div>
        <h2 className="font-semibold text-slate-950">{title}</h2>
        <p className="text-sm text-slate-500">{detail}</p>
      </div>
    </div>
  )
}

const SHORTCUTS = [
  { href: "/dashboard/stock/models", icon: Layers, title: "Catalogue des modèles" },
  { href: "/dashboard/stock/equipments", icon: Warehouse, title: "Inventaire physique" },
  { href: "/dashboard/stock/assignments", icon: ArrowLeftRight, title: "Affectations conservées" },
]

export default async function StockDashboardPage() {
  const overview = await getStockOverview()
  const hasReconciliationGap =
    overview.unresolvedAssignments > 0 ||
    overview.physicalEquipments === 0
  const statusCount = (status: keyof typeof STATUS_LABELS) =>
    overview.statusDistribution.find((item) => item.status === status)?.count ?? 0

  const shortcutDetails = [
    "Marques, catégories et compteurs physiques associés.",
    "Identité, série, localisation, état et affectation active.",
    `${overview.legacyAssignments} lignes historiques préservées, dont ${overview.linkedAssignments} reliées au parc.`,
  ]

  const blue = "bg-blue-50 text-blue-700 ring-blue-100"
  const neutral = "bg-slate-50 text-slate-600 ring-slate-200"

  return (
    <div className="space-y-6">
      <header className="flex flex-col justify-between gap-4 border-b border-slate-200 pb-5 lg:flex-row lg:items-center">
        <div className="flex items-start gap-4">
          <span className="grid size-12 shrink-0 place-items-center rounded-xl bg-slate-900 text-white">
            <MonitorSmartphone className="size-6" strokeWidth={1.75} aria-hidden />
          </span>
          <div>
            <h1 className="text-2xl font-semibold tracking-tight text-slate-950">Gestion du stock</h1>
            <p className="mt-1 max-w-2xl text-sm text-slate-500">
              Parc informatique : modèles, équipements physiques, affectations et mouvements.
            </p>
          </div>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button asChild variant="outline">
            <Link href="/dashboard/stock/history"><History className="size-4" /> Historique</Link>
          </Button>
          <Button asChild>
            <Link href="/dashboard/stock/equipments"><Settings2 className="size-4" /> Gérer le parc</Link>
          </Button>
        </div>
      </header>

      {hasReconciliationGap && (
        <div className="flex flex-col gap-3 rounded-xl border border-amber-200 border-l-4 border-l-amber-500 bg-amber-50 p-4 sm:flex-row sm:items-start">
          <TriangleAlert className="size-5 shrink-0 text-amber-600" aria-hidden />
          <div className="min-w-0 flex-1">
            <p className="font-semibold text-amber-950">Réconciliation du parc en attente</p>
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
        <MetricCard label="Modèles actifs" value={overview.activeModels} detail="Références du catalogue, sans quantité physique." icon={Layers} href="/dashboard/stock/models" tone={blue} />
        <MetricCard label="Matériels attribués" value={overview.activeAssignments} detail={`${overview.unresolvedAssignments} affectations historiques à rapprocher.`} icon={UserCheck} href="/dashboard/stock/assignments" tone={blue} />
        <MetricCard label="Matériels disponibles" value={overview.availableEquipments} detail="Présence confirmée, fonctionnels et non attribués." icon={PackageCheck} href="/dashboard/stock/equipments?status=available" tone="bg-emerald-50 text-emerald-700 ring-emerald-100" />
        <MetricCard label="Opérations d’attribution" value={overview.attributionOperations} detail="Mouvements confirmés et affectations historiques à rapprocher." icon={ArrowLeftRight} href="/dashboard/stock/assignments?state=all" tone={blue} />
      </div>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 2xl:grid-cols-5">
        <MetricCard label="Équipements physiques" value={overview.physicalEquipments} detail="Équipements confirmés et unités historiques consolidées." icon={Laptop} href="/dashboard/stock/equipments" tone={neutral} />
        <MetricCard label="En maintenance" value={statusCount("maintenance")} detail="Équipements physiques déclarés en maintenance." icon={Wrench} href="/dashboard/stock/equipments?status=maintenance" tone="bg-amber-50 text-amber-700 ring-amber-100" />
        <MetricCard label="Hors service" value={statusCount("out_of_service")} detail="Équipements physiques hors service." icon={PowerOff} href="/dashboard/stock/equipments?status=out_of_service" tone="bg-orange-50 text-orange-700 ring-orange-100" />
        <MetricCard label="Réformés" value={statusCount("retired")} detail="Équipements physiques réformés." icon={Archive} href="/dashboard/stock/equipments?status=retired" tone={neutral} />
        <MetricCard label="Affectations à rapprocher" value={overview.unresolvedAssignments} detail="Affectations historiques sans équipement lié ; aucune conversion automatique." icon={Unlink} href="/dashboard/stock/assignments?state=unresolved" tone="bg-rose-50 text-rose-700 ring-rose-100" />
      </div>

      <div className="grid gap-5 xl:grid-cols-3">
        <section className={`${CARD} xl:col-span-2`}>
          <SectionHeader icon={ChartColumnBig} title="Parc par catégorie" detail="Équipements physiques et situation actuelle." />
          <div className="space-y-4 p-5">
            {overview.categoryDistribution.map((category) => {
              const width = overview.physicalEquipments > 0
                ? Math.max(2, Math.round(category.equipmentCount / overview.physicalEquipments * 100))
                : 0
              return (
                <div key={category.categoryId}>
                  <div className="mb-2 flex flex-wrap items-center justify-between gap-x-3 text-sm">
                    <span className="truncate font-medium text-slate-800">{category.categoryName}</span>
                    <span className="tabular-nums text-slate-500">
                      {category.equipmentCount} au total, {category.activeCount} attribués, {category.availableCount} disponibles
                    </span>
                  </div>
                  <div className="h-1.5 overflow-hidden rounded-full bg-slate-100">
                    <div className="h-full rounded-full bg-blue-600" style={{ width: `${width}%` }} />
                  </div>
                </div>
              )
            })}
          </div>
        </section>

        <section className={CARD}>
          <SectionHeader icon={Gauge} title="Statut du parc" detail="Équipements physiques enregistrés." />
          <ul className="divide-y divide-slate-100 px-5 py-2">
            {overview.statusDistribution.map((item) => {
              const { icon: Icon, color } = STATUS_STYLES[item.status]
              return (
                <li key={item.status} className="flex items-center gap-3 py-2.5 text-sm">
                  <Icon className={`size-4 ${color}`} aria-hidden />
                  <span className="flex-1 text-slate-700">{STATUS_LABELS[item.status]}</span>
                  <span className="font-semibold tabular-nums text-slate-950">{item.count}</span>
                </li>
              )
            })}
          </ul>
        </section>
      </div>

      <section className={CARD}>
        <SectionHeader icon={Building2} title="Répartition par filiale" detail="Équipements physiques dont la filiale est renseignée." />
        <div className="p-5">
          {overview.subsidiaryDistribution.length ? (
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {overview.subsidiaryDistribution.map((item) => (
                <div key={item.subsidiaryId} className="flex items-center gap-3 rounded-lg border border-slate-200 px-4 py-3">
                  <Building2 className="size-4 shrink-0 text-slate-400" aria-hidden />
                  <span className="flex-1 truncate text-sm text-slate-700">{item.name}</span>
                  <span className="font-semibold tabular-nums text-slate-950">{item.count}</span>
                </div>
              ))}
            </div>
          ) : <p className="text-sm text-slate-500">Aucune filiale disponible dans les données Supabase.</p>}
        </div>
      </section>

      <nav className="grid gap-4 md:grid-cols-3" aria-label="Accès rapides">
        {SHORTCUTS.map(({ href, icon, title }, index) => (
          <Link key={href} href={href} className={`${CARD} ${INTERACTIVE} flex items-start gap-4 p-5`}>
            <IconTile icon={icon} tone={neutral} />
            <div>
              <h2 className="font-semibold text-slate-950">{title}</h2>
              <p className="mt-1 text-sm leading-6 text-slate-500">{shortcutDetails[index]}</p>
            </div>
          </Link>
        ))}
      </nav>
    </div>
  )
}