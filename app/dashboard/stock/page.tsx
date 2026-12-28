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
  archived: "Archivés",
}

const STATUS_STYLES: Record<keyof typeof STATUS_LABELS, { icon: LucideIcon; color: string }> = {
  unconfirmed: { icon: CircleHelp, color: "text-slate-500" },
  available: { icon: CircleCheck, color: "text-emerald-600" },
  assigned: { icon: UserCheck, color: "text-blue-600" },
  maintenance: { icon: Wrench, color: "text-amber-600" },
  out_of_service: { icon: PowerOff, color: "text-orange-600" },
  retired: { icon: Archive, color: "text-slate-500" },
  lost: { icon: SearchX, color: "text-rose-600" },
  archived: { icon: Archive, color: "text-slate-500" },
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
  const physicalStatusCount = (status: keyof typeof STATUS_LABELS) =>
    overview.statusDistribution.find((item) => item.status === status)?.physicalCount ?? 0
  const historicalStatusCount = (status: keyof typeof STATUS_LABELS) =>
    overview.statusDistribution.find((item) => item.status === status)?.historicalCount ?? 0
  const statusDetail = (status: keyof typeof STATUS_LABELS) => {
    const physicalCount = physicalStatusCount(status)
    const historicalCount = historicalStatusCount(status)
    if (physicalCount > 0 || historicalCount > 0) {
      return `${physicalCount} équipement${physicalCount > 1 ? "s" : ""} physique${physicalCount > 1 ? "s" : ""} · ${historicalCount} historique${historicalCount > 1 ? "s" : ""}.`
    }
    return "Aucun matériel enregistré dans ce statut."
  }

  const shortcutDetails = [
    "Marques, catégories et compteurs physiques associés.",
    "Identité, série, localisation, état et affectation active.",
    `${overview.legacyAssignments} lignes historiques préservées, dont ${overview.linkedAssignments} reliées au parc.`,
  ]

  const blue = "bg-blue-50 text-blue-700 ring-blue-100"
  const neutral = "bg-slate-50 text-slate-600 ring-slate-200"
  const inventoryCount = overview.categoryDistribution.reduce(
    (total, category) => total + category.equipmentCount,
    0,
  )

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
              à un équipement physique. {overview.identifiableUnresolvedAssignments} disposent
              d’un numéro de série ou d’un IMEI exploitable pour un rapprochement manuel.
              Aucune affectation n’est convertie automatiquement.
            </p>
            <p className="mt-2 text-xs leading-5 text-amber-700">
              Stratégie : vérifier physiquement l’identifiant et le modèle, enregistrer explicitement
              l’équipement, puis lier une seule affectation historique au candidat vérifié.
            </p>
          </div>
          <Badge variant="outline" className="w-fit border-amber-300 bg-white text-amber-800">
            {overview.physicalEquipments} équipement{overview.physicalEquipments > 1 ? "s" : ""} enregistré{overview.physicalEquipments > 1 ? "s" : ""}
          </Badge>
        </div>
      )}

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-5">
        <MetricCard label="Modèles actifs" value={overview.activeModels} detail="Références du catalogue, sans quantité physique." icon={Layers} href="/dashboard/stock/models?status=active" tone={blue} />
        <MetricCard label="Équipements affectés" value={overview.assignedPhysicalEquipments} detail="Équipements physiques ayant une affectation active." icon={UserCheck} href="/dashboard/stock/assignments?state=active" tone={blue} />
        <MetricCard
          label="Disponibles à rapprocher"
          value={overview.availableHistoricalAssignments}
          detail={`${overview.availablePhysicalEquipments} disponible${overview.availablePhysicalEquipments > 1 ? "s" : ""} physique${overview.availablePhysicalEquipments > 1 ? "s" : ""} dans le parc confirmé.`}
          icon={PackageCheck}
          href="/dashboard/stock/assignments?state=available"
          tone="bg-emerald-50 text-emerald-700 ring-emerald-100"
        />
        <MetricCard
          label="Équipements disponibles"
          value={overview.availablePhysicalEquipments}
          detail="Matériels physiques confirmés, évalués et non attribués."
          icon={PackageCheck}
          href="/dashboard/stock/equipments?status=available"
          tone="bg-emerald-50 text-emerald-700 ring-emerald-100"
        />
        <MetricCard label="Opérations d’attribution" value={overview.attributionOperations} detail="Mouvements confirmés et affectations historiques conservées." icon={ArrowLeftRight} href="/dashboard/stock/history?type=attribution" tone={blue} />
      </div>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 2xl:grid-cols-6">
        <MetricCard
          label="Équipements physiques"
          value={overview.physicalEquipments}
          detail={overview.physicalEquipments > 0
            ? "Équipements confirmés enregistrés dans le parc physique."
            : `${overview.unresolvedAssignments} affectations historiques existent, mais aucun équipement physique n’est encore confirmé.`}
          icon={Laptop}
          href="/dashboard/stock/equipments"
          tone={neutral}
        />
        <MetricCard label="En maintenance" value={physicalStatusCount("maintenance")} detail={statusDetail("maintenance")} icon={Wrench} href="/dashboard/stock/equipments?status=maintenance" tone="bg-amber-50 text-amber-700 ring-amber-100" />
        <MetricCard label="Hors service" value={physicalStatusCount("out_of_service")} detail={statusDetail("out_of_service")} icon={PowerOff} href="/dashboard/stock/equipments?status=out_of_service" tone="bg-orange-50 text-orange-700 ring-orange-100" />
        <MetricCard label="Réformés" value={physicalStatusCount("retired")} detail={statusDetail("retired")} icon={Archive} href="/dashboard/stock/equipments?status=retired" tone={neutral} />
        <MetricCard label="Équipements indisponibles" value={overview.unavailablePhysicalEquipments} detail="Non confirmés, en maintenance, hors service, réformés ou perdus." icon={TriangleAlert} href="/dashboard/stock/equipments" tone="bg-amber-50 text-amber-700 ring-amber-100" />
        <MetricCard label="Affectations à rapprocher" value={overview.unresolvedAssignments} detail="Affectations historiques sans équipement lié ; aucune conversion automatique." icon={Unlink} href="/dashboard/stock/assignments?state=unresolved" tone="bg-rose-50 text-rose-700 ring-rose-100" />
      </div>

      <div className="grid gap-5 xl:grid-cols-3">
        <section className={`${CARD} xl:col-span-2`}>
          <SectionHeader icon={ChartColumnBig} title="Parc par catégorie" detail="Équipements physiques et affectations historiques non rapprochées, identifiés séparément." />
          <div className="space-y-4 p-5">
            {overview.categoryDistribution.map((category) => {
              const width = inventoryCount > 0
                ? Math.max(2, Math.round(category.equipmentCount / inventoryCount * 100))
                : 0
              return (
                <div key={category.categoryId}>
                  <div className="mb-2 flex flex-wrap items-center justify-between gap-x-3 text-sm">
                    <span className="truncate font-medium text-slate-800">{category.categoryName}</span>
                    <span className="tabular-nums text-slate-500">
                      {category.physicalCount} physique{category.physicalCount > 1 ? "s" : ""}, {category.historicalCount} historique{category.historicalCount > 1 ? "s" : ""}
                    </span>
                  </div>
                  <div className="h-1.5 overflow-hidden rounded-full bg-slate-100">
                    <div className="h-full rounded-full bg-blue-600" style={{ width: `${width}%` }} />
                  </div>
                  <div className="mt-1 text-xs text-slate-500">
                    {category.activeCount} attribué{category.activeCount > 1 ? "s" : ""} · {category.availableCount} disponible{category.availableCount > 1 ? "s" : ""}
                  </div>
                </div>
              )
            })}
          </div>
        </section>

        <section className={CARD}>
          <SectionHeader icon={Gauge} title="Statut du parc" detail="Les volumes physiques et historiques sont distingués." />
          <ul className="divide-y divide-slate-100 px-5 py-2">
            {overview.statusDistribution.map((item) => {
              const { icon: Icon, color } = STATUS_STYLES[item.status]
              return (
                <li key={item.status} className="flex items-center gap-3 py-2.5 text-sm">
                  <Icon className={`size-4 ${color}`} aria-hidden />
                  <span className="flex-1 text-slate-700">{STATUS_LABELS[item.status]}</span>
                  <div className="text-right">
                    <p className="font-semibold tabular-nums text-slate-950">{item.count}</p>
                    <p className="text-[11px] text-slate-500">{item.physicalCount} phys. · {item.historicalCount} hist.</p>
                  </div>
                </li>
              )
            })}
          </ul>
        </section>
      </div>

      <section className={CARD}>
        <SectionHeader icon={Building2} title="Répartition par filiale" detail="Source physique confirmée et source historique, sans conversion automatique." />
        <div className="p-5">
          {overview.subsidiaryDistribution.some((item) => item.count > 0) ? (
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {overview.subsidiaryDistribution.filter((item) => item.count > 0).map((item) => (
                <div key={item.subsidiaryId} className="flex items-center gap-3 rounded-lg border border-slate-200 px-4 py-3">
                  <Building2 className="size-4 shrink-0 text-slate-400" aria-hidden />
                  <span className="flex-1 truncate text-sm text-slate-700">{item.name}</span>
                  <div className="text-right">
                    <p className="font-semibold tabular-nums text-slate-950">{item.count}</p>
                    <p className="text-[11px] text-slate-500">{item.physicalCount} phys. · {item.historicalCount} hist.</p>
                  </div>
                </div>
              ))}
            </div>
          ) : <p className="text-sm text-slate-500">Aucun matériel rattaché à une filiale n’est disponible dans Supabase.</p>}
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