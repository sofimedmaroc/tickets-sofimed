"use client"

import { useEffect, useMemo, useState } from "react"
import Link from "next/link"
import { Eye, PackageSearch, Search } from "lucide-react"

import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import type { StockModelSummary } from "@/lib/stock-types"
import { StockEditDialog } from "../_components/stock-edit-dialog"

type ModelStatusFilter = "all" | "active" | "inactive"

export function CatalogueTable({
  models,
  isAdmin,
  initialStatus = "all",
}: {
  models: StockModelSummary[]
  isAdmin: boolean
  initialStatus?: ModelStatusFilter
}) {
  const [query, setQuery] = useState("")
  const [category, setCategory] = useState("all")
  const [status, setStatus] = useState<ModelStatusFilter>(initialStatus)
  useEffect(() => setStatus(initialStatus), [initialStatus])
  const categories = useMemo(
    () => Array.from(new Set(models.map((model) => model.category?.name).filter(Boolean))) as string[],
    [models],
  )
  const filtered = useMemo(() => {
    const search = query.trim().toLowerCase()
    return models.filter((model) =>
      (!search || [model.name, model.brand, model.model, model.model_number, model.category?.name]
        .some((value) => value?.toLowerCase().includes(search))) &&
      (category === "all" || model.category?.name === category) &&
      (status === "all" || (status === "active" ? model.is_active : !model.is_active))
    )
  }, [category, models, query, status])

  return (
    <div className="space-y-4">
      <div className="grid gap-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm md:grid-cols-[1fr_220px_180px]">
        <div className="relative">
          <Search className="absolute left-3 top-1/2 size-4 -translate-y-1/2 text-slate-400" />
          <Input
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="Rechercher nom, marque, référence…"
            className="pl-9"
          />
        </div>
        <Select value={category} onValueChange={setCategory}>
          <SelectTrigger><SelectValue placeholder="Toutes les catégories" /></SelectTrigger>
          <SelectContent>
            <SelectItem value="all">Toutes les catégories</SelectItem>
            {categories.map((item) => <SelectItem key={item} value={item}>{item}</SelectItem>)}
          </SelectContent>
        </Select>
        <Select
          value={status}
          onValueChange={(value) => {
            const nextStatus = value as ModelStatusFilter
            setStatus(nextStatus)
            const params = new URLSearchParams(window.location.search)
            if (nextStatus === "all") params.delete("status")
            else params.set("status", nextStatus)
            const nextUrl = params.size ? `${window.location.pathname}?${params}` : window.location.pathname
            window.history.replaceState(null, "", nextUrl)
          }}
        >
          <SelectTrigger><SelectValue placeholder="Tous les statuts" /></SelectTrigger>
          <SelectContent>
            <SelectItem value="all">Tous les statuts</SelectItem>
            <SelectItem value="active">Actifs</SelectItem>
            <SelectItem value="inactive">Inactifs</SelectItem>
          </SelectContent>
        </Select>
      </div>

      <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
        <div className="overflow-x-auto">
          <table className="w-full min-w-[900px] text-sm">
            <thead className="bg-slate-50 text-left text-xs uppercase tracking-wide text-slate-500">
              <tr>
                <th className="px-4 py-3">Modèle</th>
                <th className="px-4 py-3">Catégorie</th>
                <th className="px-4 py-3 text-center">Physiques</th>
                <th className="px-4 py-3 text-center">Historique</th>
                <th className="px-4 py-3 text-center">Attribués</th>
                <th className="px-4 py-3 text-center">Disponibles</th>
                <th className="px-4 py-3">À rapprocher</th>
                <th className="px-4 py-3">Statut</th>
                <th className="px-4 py-3 text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filtered.map((model) => (
                <tr key={model.id} className="hover:bg-slate-50/70">
                  <td className="px-4 py-4">
                    <p className="font-semibold text-slate-950">{model.brand} · {model.model}</p>
                    <p className="mt-1 text-xs text-slate-500">{model.name} · {model.model_number}</p>
                  </td>
                  <td className="px-4 py-4">{model.category?.name || "—"}</td>
                  <td className="px-4 py-4 text-center font-semibold">{model.equipmentCount}</td>
                  <td className="px-4 py-4 text-center text-amber-700">{model.historicalCount}</td>
                  <td className="px-4 py-4 text-center text-emerald-700">{model.assignedCount}</td>
                  <td className="px-4 py-4 text-center text-blue-700">{model.availableCount}</td>
                  <td className="px-4 py-4">
                    {model.unresolvedLegacyCount > 0
                      ? <Badge variant="outline" className="border-amber-200 bg-amber-50 text-amber-800">{model.unresolvedLegacyCount} historique(s)</Badge>
                      : <span className="text-slate-400">—</span>}
                  </td>
                  <td className="px-4 py-4">
                    <Badge variant="outline" className={model.is_active ? "border-emerald-200 bg-emerald-50 text-emerald-700" : "text-slate-500"}>
                      {model.is_active ? "Actif" : "Inactif"}
                    </Badge>
                  </td>
                  <td className="px-4 py-4 text-right">
                    <div className="flex justify-end gap-1">
                      {isAdmin && <StockEditDialog model={model} onSuccess={() => window.location.reload()} />}
                      <Button asChild variant="ghost" size="sm">
                        <Link href={`/dashboard/stock/equipments?model=${model.id}`}>
                          <Eye className="size-4" /> Voir
                        </Link>
                      </Button>
                    </div>
                  </td>
                </tr>
              ))}
              {filtered.length === 0 && (
                <tr>
                  <td colSpan={9} className="px-4 py-14 text-center text-slate-500">
                    <PackageSearch className="mx-auto mb-3 size-8 text-slate-300" />
                    Aucun modèle ne correspond aux filtres.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
        <div className="border-t border-slate-100 px-4 py-3 text-xs text-slate-500">
          {filtered.length} modèle{filtered.length > 1 ? "s" : ""} affiché{filtered.length > 1 ? "s" : ""}
        </div>
      </div>
    </div>
  )
}

