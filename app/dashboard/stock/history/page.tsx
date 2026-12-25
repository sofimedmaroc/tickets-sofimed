import Link from "next/link"
import { ArrowLeft, History } from "lucide-react"

import { Button } from "@/components/ui/button"
import { getStockMovements } from "@/lib/stock"
import { HistoryWorkspace } from "./history-workspace"

export const dynamic = "force-dynamic"

export default async function StockHistoryPage({
  searchParams,
}: {
  searchParams: Promise<{ equipment?: string; type?: string }>
}) {
  const [movements, params] = await Promise.all([getStockMovements(), searchParams])
  const initialType =
    params.type === "attribution" ||
    movements.some((movement) => movement.movement_type === params.type)
      ? params.type
      : "all"

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <p className="text-sm font-medium text-blue-600">Audit</p>
          <h1 className="mt-1 flex items-center gap-2 text-3xl font-bold tracking-tight text-slate-950">
            <History className="size-7 text-blue-600" /> Historique des mouvements
          </h1>
          <p className="mt-2 text-sm text-slate-500">
            Entrées, attributions, restitutions, transferts et changements de statut.
          </p>
        </div>
        <Button asChild variant="outline"><Link href="/dashboard/stock"><ArrowLeft className="size-4" /> Tableau de bord</Link></Button>
      </div>
      <HistoryWorkspace
        movements={movements}
        initialEquipmentId={params.equipment}
        initialType={initialType}
      />
    </div>
  )
}

