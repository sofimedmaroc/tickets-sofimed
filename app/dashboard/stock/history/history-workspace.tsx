"use client"

import { useEffect, useMemo, useState } from "react"
import { Search } from "lucide-react"

import { Badge } from "@/components/ui/badge"
import { Input } from "@/components/ui/input"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import type { StockMovementDetails } from "@/lib/stock-types"
import { isAttributionOperation } from "@/lib/stock-rules"

const TYPE_LABELS: Record<string, string> = {
  entry: "Entrée",
  assignment: "Attribution",
  return: "Restitution",
  reassignment: "Réaffectation",
  transfer: "Transfert",
  maintenance_start: "Entrée maintenance",
  maintenance_end: "Retour maintenance",
  status_change: "Changement de statut",
  retirement: "Réforme",
  loss: "Perte",
  legacy_snapshot: "Reprise historique",
}

export function HistoryWorkspace({
  movements,
  initialEquipmentId,
  initialType = "all",
}: {
  movements: StockMovementDetails[]
  initialEquipmentId?: string
  initialType?: string
}) {
  const [query, setQuery] = useState("")
  const [type, setType] = useState(initialType)
  const [equipmentId, setEquipmentId] = useState(initialEquipmentId || "all")
  useEffect(() => setEquipmentId(initialEquipmentId || "all"), [initialEquipmentId])
  useEffect(() => setType(initialType), [initialType])
  const equipmentOptions = useMemo(() => {
    const items = new Map<string, string>()
    movements.forEach((movement) => {
      if (movement.equipment && movement.equipment_id) {
        items.set(
          movement.equipment_id,
          movement.equipment.equipment_number || movement.equipment.serial_number || movement.equipment_id.slice(0, 8),
        )
      }
    })
    return Array.from(items, ([id, label]) => ({ id, label }))
  }, [movements])
  const filtered = movements.filter((movement) => {
    const search = query.trim().toLowerCase()
    return (type === "all" ||
      (type === "attribution" ? isAttributionOperation(movement) : movement.movement_type === type)) &&
      (equipmentId === "all" || movement.equipment_id === equipmentId) &&
      (!search || [
        TYPE_LABELS[movement.movement_type],
        movement.comment,
        movement.equipment?.equipment_number,
        movement.equipment?.serial_number,
        movement.actor?.full_name,
        movement.collaborator?.full_name,
        movement.model?.brand,
        movement.model?.model,
      ].some((value) => value?.toLowerCase().includes(search)))
  })

  return (
    <div className="space-y-5">
      <div className="grid gap-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm md:grid-cols-[1fr_220px_260px]">
        <div className="relative">
          <Search className="absolute left-3 top-1/2 size-4 -translate-y-1/2 text-slate-400" />
          <Input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Équipement, collaborateur, responsable…" className="pl-9" />
        </div>
        <Select
          value={type}
          onValueChange={(value) => {
            setType(value)
            const params = new URLSearchParams(window.location.search)
            if (value === "all") params.delete("type")
            else params.set("type", value)
            const nextUrl = params.size ? `${window.location.pathname}?${params}` : window.location.pathname
            window.history.replaceState(null, "", nextUrl)
          }}
        >
          <SelectTrigger><SelectValue placeholder="Type d’opération" /></SelectTrigger>
          <SelectContent>
            <SelectItem value="all">Tous les types</SelectItem>
            <SelectItem value="attribution">Attributions et réaffectations</SelectItem>
            {Object.entries(TYPE_LABELS).map(([value, label]) => <SelectItem key={value} value={value}>{label}</SelectItem>)}
          </SelectContent>
        </Select>
        <Select value={equipmentId} onValueChange={setEquipmentId}>
          <SelectTrigger><SelectValue placeholder="Équipement" /></SelectTrigger>
          <SelectContent>
            <SelectItem value="all">Tous les équipements</SelectItem>
            {equipmentOptions.map((item) => <SelectItem key={item.id} value={item.id}>{item.label}</SelectItem>)}
          </SelectContent>
        </Select>
      </div>

      <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
        {filtered.length === 0 ? (
          <div className="px-6 py-20 text-center">
            <p className="font-semibold text-slate-800">Aucun mouvement enregistré</p>
            <p className="mt-2 text-sm text-slate-500">
              Aucun mouvement physique ni aucune affectation historique ne correspond au filtre.
            </p>
          </div>
        ) : (
          <div className="divide-y divide-slate-100">
            {filtered.map((movement) => (
              <div key={movement.id} className="grid gap-4 px-5 py-5 md:grid-cols-[170px_1fr_240px]">
                <div>
                  <p className="font-medium text-slate-900">
                    {new Date(movement.occurred_at).toLocaleDateString("fr-FR")}
                  </p>
                  <p className="mt-1 text-xs text-slate-500">
                    {new Date(movement.occurred_at).toLocaleTimeString("fr-FR", { hour: "2-digit", minute: "2-digit" })}
                  </p>
                </div>
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <Badge variant="outline">{TYPE_LABELS[movement.movement_type] || movement.movement_type}</Badge>
                    {movement.source === "historical_assignment" && (
                      <Badge variant="outline" className="border-amber-200 bg-amber-50 text-amber-800">Historique à rapprocher</Badge>
                    )}
                    {(movement.old_status || movement.new_status) && (
                      <span className="text-xs text-slate-500">
                        {movement.old_status || "—"} → {movement.new_status || "—"}
                      </span>
                    )}
                  </div>
                  <p className="mt-2 truncate font-semibold text-slate-950">
                    {movement.model ? `${movement.model.brand} · ${movement.model.model}` : "Équipement introuvable"}
                  </p>
                  <p className="mt-1 font-mono text-xs text-slate-500">
                    {movement.equipment?.equipment_number || movement.equipment?.serial_number || movement.equipment_id || "Aucun équipement physique lié"}
                  </p>
                  {movement.comment && <p className="mt-2 text-sm text-slate-600">{movement.comment}</p>}
                </div>
                <div className="text-sm md:text-right">
                  <p className="text-slate-700">Responsable : {movement.actor?.full_name || movement.actor_id || "Non enregistré"}</p>
                  {movement.collaborator && <p className="mt-1 text-slate-500">Collaborateur : {movement.collaborator.full_name}</p>}
                </div>
              </div>
            ))}
          </div>
        )}
        <div className="border-t border-slate-100 px-5 py-3 text-xs text-slate-500">
          {filtered.length} mouvement(s) · historique en ajout uniquement
        </div>
      </div>
    </div>
  )
}

