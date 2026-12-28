"use client"

import { useEffect, useMemo, useState, useTransition } from "react"
import Link from "next/link"
import { useRouter } from "next/navigation"
import { Archive, ArchiveRestore, Eye, PackageSearch, Search } from "lucide-react"
import { toast } from "sonner"

import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import { Input } from "@/components/ui/input"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import type { StockModelSummary } from "@/lib/stock-types"
import { toggleStockModelStatus } from "../_actions"
import { StockEditDialog } from "../_components/stock-edit-dialog"
import {
  STOCK_TABLE_CELL,
  STOCK_TABLE_CONTAINER,
  STOCK_TABLE_EMPTY,
  STOCK_TABLE_FOOTER,
  STOCK_TABLE_HEADER,
  STOCK_TABLE_ROW,
  STOCK_TABLE_TOOLBAR,
} from "../_components/table-styles"

type ModelStatusFilter = "all" | "active" | "archived"

export function CatalogueTable({
  models,
  isAdmin,
  initialStatus = "all",
}: {
  models: StockModelSummary[]
  isAdmin: boolean
  initialStatus?: ModelStatusFilter
}) {
  const router = useRouter()
  const [query, setQuery] = useState("")
  const [category, setCategory] = useState("all")
  const [status, setStatus] = useState<ModelStatusFilter>(initialStatus)
  const [modelToToggle, setModelToToggle] = useState<StockModelSummary | null>(null)
  const [isPending, startTransition] = useTransition()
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

  function confirmStatusChange() {
    if (!modelToToggle) return

    startTransition(async () => {
      const result = await toggleStockModelStatus(modelToToggle.id)
      if (result?.error) {
        toast.error(result.error)
        return
      }

      toast.success(modelToToggle.is_active ? "Modèle archivé." : "Modèle réactivé.")
      setModelToToggle(null)
      router.refresh()
    })
  }

  return (
    <div className="space-y-4">
      <div className={`${STOCK_TABLE_TOOLBAR} md:grid-cols-[1fr_220px_180px]`}>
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
            <SelectItem value="archived">Archivés</SelectItem>
          </SelectContent>
        </Select>
      </div>

      <div className={STOCK_TABLE_CONTAINER}>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[900px] text-sm">
            <thead className={STOCK_TABLE_HEADER}>
              <tr>
                <th className="px-4 py-3">Modèle</th>
                <th className="px-4 py-3">Catégorie</th>
                <th className="px-4 py-3 text-center">Physiques</th>
                <th className="px-4 py-3 text-center">Historique</th>
                <th className="px-4 py-3 text-center">Attribués</th>
                <th className="px-4 py-3 text-center">Disponibles</th>
                <th className="px-4 py-3 text-center">Indisponibles</th>
                <th className="px-4 py-3">À rapprocher</th>
                <th className="px-4 py-3">Statut</th>
                <th className="min-w-[190px] px-4 py-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filtered.map((model) => (
                <tr key={model.id} className={STOCK_TABLE_ROW}>
                  <td className={STOCK_TABLE_CELL}>
                    <p className="font-semibold text-slate-950">{model.brand} · {model.model}</p>
                    <p className="mt-1 text-xs text-slate-500">{model.name} · {model.model_number}</p>
                  </td>
                  <td className="px-4 py-4">{model.category?.name || "—"}</td>
                  <td className="px-4 py-4 text-center font-semibold">{model.equipmentCount}</td>
                  <td className="px-4 py-4 text-center text-amber-700">{model.historicalCount}</td>
                  <td className="px-4 py-4 text-center text-emerald-700">{model.assignedCount}</td>
                  <td className="px-4 py-4 text-center text-blue-700">{model.availableCount}</td>
                  <td className="px-4 py-4 text-center text-slate-600">{model.unavailableCount}</td>
                  <td className="px-4 py-4">
                    {model.unresolvedLegacyCount > 0
                      ? <Badge variant="outline" className="border-amber-200 bg-amber-50 text-amber-800">{model.unresolvedLegacyCount} historique(s)</Badge>
                      : <span className="text-slate-400">—</span>}
                  </td>
                  <td className="px-4 py-4">
                    <Badge variant="outline" className={model.is_active ? "border-emerald-200 bg-emerald-50 text-emerald-700" : "text-slate-500"}>
                      {model.is_active ? "Actif" : "Archivé"}
                    </Badge>
                  </td>
                  <td className="px-4 py-4 text-right">
                    <div className="flex items-center justify-end gap-2 whitespace-nowrap">
                      {isAdmin && <StockEditDialog model={model} onSuccess={() => window.location.reload()} />}
                      {isAdmin && (
                        <Button
                          variant="outline"
                          size="sm"
                          className="h-8 shrink-0 gap-1.5 px-2.5 text-xs"
                          onClick={() => setModelToToggle(model)}
                          disabled={isPending}
                          aria-label={model.is_active ? `Archiver ${model.name}` : `Réactiver ${model.name}`}
                        >
                          {model.is_active
                            ? <><Archive className="size-3.5" /> Archiver</>
                            : <><ArchiveRestore className="size-3.5" /> Réactiver</>}
                        </Button>
                      )}
                      <Button asChild variant="outline" size="sm" className="h-8 shrink-0 gap-1.5 px-2.5 text-xs">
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
                  <td colSpan={10} className={STOCK_TABLE_EMPTY}>
                    <PackageSearch className="mx-auto mb-3 size-8 text-slate-300" />
                    Aucun modèle ne correspond aux filtres.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
        <div className={STOCK_TABLE_FOOTER}>
          {filtered.length} modèle{filtered.length > 1 ? "s" : ""} affiché{filtered.length > 1 ? "s" : ""}
        </div>
      </div>

      <Dialog
        open={modelToToggle !== null}
        onOpenChange={(open) => {
          if (!open && !isPending) setModelToToggle(null)
        }}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{modelToToggle?.is_active ? "Archiver le modèle ?" : "Réactiver le modèle ?"}</DialogTitle>
            <DialogDescription>
              {modelToToggle?.is_active
                ? `Le modèle « ${modelToToggle.name} » ne pourra plus être utilisé pour créer de nouveaux équipements. Les équipements existants et leur historique seront conservés.`
                : `Le modèle « ${modelToToggle?.name} » sera de nouveau disponible pour créer des équipements.`}
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              onClick={() => setModelToToggle(null)}
              disabled={isPending}
            >
              Annuler
            </Button>
            <Button
              type="button"
              variant={modelToToggle?.is_active ? "destructive" : "default"}
              onClick={confirmStatusChange}
              disabled={isPending || !modelToToggle}
            >
              {isPending
                ? "Enregistrement…"
                : modelToToggle?.is_active
                  ? "Confirmer l’archivage"
                  : "Confirmer la réactivation"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  )
}

