import Link from "next/link"
import { ArrowLeft, Monitor } from "lucide-react"

import { getCurrentUserProfile } from "@/app/dashboard/_actions"
import { Button } from "@/components/ui/button"
import { getStockEquipments, getStockReferences } from "@/lib/stock"
import { EquipmentWorkspace } from "./equipment-workspace"

export const dynamic = "force-dynamic"

export default async function StockEquipmentPage({
  searchParams,
}: {
  searchParams: Promise<{ model?: string; status?: string }>
}) {
  const [equipment, references, profile, params] = await Promise.all([
    getStockEquipments(),
    getStockReferences(),
    getCurrentUserProfile(),
    searchParams,
  ])

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <p className="text-sm font-medium text-blue-600">Parc physique</p>
          <h1 className="mt-1 flex items-center gap-2 text-3xl font-bold tracking-tight text-slate-950">
            <Monitor className="size-7 text-blue-600" /> Équipements
          </h1>
          <p className="mt-2 text-sm text-slate-500">Chaque ligne correspond à un équipement physique distinct.</p>
        </div>
        <Button asChild variant="outline"><Link href="/dashboard/stock"><ArrowLeft className="size-4" /> Tableau de bord</Link></Button>
      </div>
      <EquipmentWorkspace
        equipment={equipment}
        references={{
          ...references,
          categories: references.categories,
          models: references.models.map((model) => ({ id: model.id, name: model.name, brand: model.brand, model: model.model })),
        }}
        isAdmin={profile?.role === "admin"}
        initialModelId={params.model}
        initialStatus={params.status}
      />
    </div>
  )
}

