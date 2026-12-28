import Link from "next/link"
import { ArrowLeft, ClipboardList } from "lucide-react"

import { getCurrentUserProfile } from "@/app/dashboard/_actions"
import { Button } from "@/components/ui/button"
import { getStockAssignments, getStockEquipments, getStockReferences } from "@/lib/stock"
import { AssignmentWorkspace } from "./assignment-workspace"

export const dynamic = "force-dynamic"

export default async function StockAssignmentsPage({
  searchParams,
}: {
  searchParams: Promise<{ state?: string }>
}) {
  const [assignments, equipments, references, profile, params] = await Promise.all([
    getStockAssignments(),
    getStockEquipments(),
    getStockReferences(),
    getCurrentUserProfile(),
    searchParams,
  ])
  const initialState =
    params.state === "active" ||
    params.state === "available" ||
    params.state === "ended" ||
    params.state === "unresolved" ||
    params.state === "all"
      ? params.state
      : "active"

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <p className="text-sm font-medium text-blue-600">Traçabilité</p>
          <h1 className="mt-1 flex items-center gap-2 text-3xl font-bold tracking-tight text-slate-950">
            <ClipboardList className="size-7 text-blue-600" /> Affectations
          </h1>
          <p className="mt-2 text-sm text-slate-500">Affectations actives, terminées et historiques conservées.</p>
        </div>
        <Button asChild variant="outline"><Link href="/dashboard/stock"><ArrowLeft className="size-4" /> Tableau de bord</Link></Button>
      </div>
      <AssignmentWorkspace
        assignments={assignments}
        equipments={equipments}
        users={references.users.map((user) => ({ id: user.id, full_name: user.full_name, email: user.email }))}
        subsidiaries={references.subsidiaries}
        isAdmin={profile?.role === "admin" && profile.is_active === true}
        canManageDocuments={
          profile?.is_active === true &&
          (profile.role === "admin" || profile.role === "manager")
        }
        initialState={initialState}
      />
    </div>
  )
}
