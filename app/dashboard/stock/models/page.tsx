import Link from "next/link"
import { ArrowLeft, Boxes } from "lucide-react"

import { Button } from "@/components/ui/button"
import { getStockModelSummaries } from "@/lib/stock"
import { getCurrentUserProfile } from "@/app/dashboard/_actions"
import { StockCreateDialog } from "../_components/stock-create-dialog"
import { CatalogueTable } from "./catalogue-table"

export const dynamic = "force-dynamic"

export default async function StockModelsPage({
  searchParams,
}: {
  searchParams: Promise<{ status?: string }>
}) {
  const [models, profile, params] = await Promise.all([
    getStockModelSummaries(),
    getCurrentUserProfile(),
    searchParams,
  ])
  const initialStatus =
    params.status === "active"
      ? "active"
      : params.status === "archived" || params.status === "inactive"
        ? "archived"
        : "all"

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <p className="text-sm font-medium text-blue-600">Catalogue</p>
          <h1 className="mt-1 flex items-center gap-2 text-3xl font-bold tracking-tight text-slate-950">
            <Boxes className="size-7 text-blue-600" /> Modèles
          </h1>
          <p className="mt-2 text-sm text-slate-500">
            Références communes ; les quantités sont issues des équipements physiques liés.
          </p>
        </div>
        <div className="flex gap-2">
          <Button asChild variant="outline">
            <Link href="/dashboard/stock"><ArrowLeft className="size-4" /> Tableau de bord</Link>
          </Button>
          {profile?.is_active === true && profile.role === "admin" && <StockCreateDialog />}
        </div>
      </div>
      <CatalogueTable
        models={models}
        isAdmin={profile?.is_active === true && profile.role === "admin"}
        initialStatus={initialStatus}
      />
    </div>
  )
}
