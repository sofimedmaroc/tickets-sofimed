"use client"

import { useEffect, useMemo, useState, useTransition } from "react"
import Link from "next/link"
import { useRouter } from "next/navigation"
import { Archive, ArchiveRestore, Ellipsis, Eye, Loader2, PackageSearch, Search, Trash2 } from "lucide-react"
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
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import { Input } from "@/components/ui/input"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import type { StockModelDeletionPreview, StockModelSummary } from "@/lib/stock-types"
import {
  deleteStockAssignmentWithAudit,
  deleteStockModel,
  getStockModelDeletionPreview,
  toggleStockModelStatus,
} from "../_actions"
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
  const [modelToDelete, setModelToDelete] = useState<StockModelSummary | null>(null)
  const [deletionPreview, setDeletionPreview] = useState<StockModelDeletionPreview | null>(null)
  const [previewError, setPreviewError] = useState<string | null>(null)
  const [loadingPreview, setLoadingPreview] = useState(false)
  const [assignmentToDelete, setAssignmentToDelete] =
    useState<StockModelDeletionPreview["assignments"][number] | null>(null)
  const [physicalReturnConfirmed, setPhysicalReturnConfirmed] = useState(false)
  const [returnCondition, setReturnCondition] = useState("")
  const [returnStatus, setReturnStatus] = useState("")
  const [deletingAssignment, setDeletingAssignment] = useState(false)
  const [deletingModel, setDeletingModel] = useState(false)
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

  async function openDeletionPreview(model: StockModelSummary) {
    setModelToDelete(model)
    setDeletionPreview(null)
    setPreviewError(null)
    setAssignmentToDelete(null)
    setLoadingPreview(true)
    try {
      const result = await getStockModelDeletionPreview(model.id)
      if (!result.data) {
        setPreviewError(result.error || "Impossible de charger les dépendances du modèle.")
        return
      }
      setDeletionPreview(result.data)
    } catch (error) {
      setPreviewError(error instanceof Error ? error.message : "Impossible de charger les dépendances du modèle.")
    } finally {
      setLoadingPreview(false)
    }
  }

  async function refreshDeletionPreview(modelId: string) {
    const result = await getStockModelDeletionPreview(modelId)
    if (!result.data) {
      setPreviewError(result.error || "Impossible d’actualiser les dépendances du modèle.")
      return
    }
    setPreviewError(null)
    setDeletionPreview(result.data)
  }

  async function confirmAssignmentDeletion() {
    if (!assignmentToDelete || deletingAssignment) return
    if (assignmentToDelete.isActive && !physicalReturnConfirmed) {
      toast.error("Confirmez d’abord la restitution physique du matériel.")
      return
    }
    if (assignmentToDelete.isActive && (!returnCondition || !returnStatus)) {
      toast.error("Indiquez la condition et le statut du matériel restitué.")
      return
    }
    if (!window.confirm(
      "Confirmez-vous la suppression définitive de cette attribution ? Les mouvements, le collaborateur et les documents/PDF seront conservés dans l’historique d’audit.",
    )) return

    setDeletingAssignment(true)
    try {
      const result = await deleteStockAssignmentWithAudit({
        assignmentId: assignmentToDelete.id,
        physicalReturnConfirmed,
        returnCondition: returnCondition || undefined,
        newStatus: returnStatus || undefined,
      })
      if (result?.error) {
        toast.error(result.error)
        return
      }

      toast.success("Attribution supprimée des vues opérationnelles ; historique et documents conservés.")
      const modelId = modelToDelete?.id
      setAssignmentToDelete(null)
      setPhysicalReturnConfirmed(false)
      setReturnCondition("")
      setReturnStatus("")
      if (modelId) await refreshDeletionPreview(modelId)
      router.refresh()
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Impossible de supprimer cette attribution.")
    } finally {
      setDeletingAssignment(false)
    }
  }

  async function confirmModelDeletion() {
    if (!modelToDelete || deletingModel || !deletionPreview) return
    if (
      deletionPreview.assignments.length > 0 ||
      deletionPreview.physicalEquipmentCount > 0 ||
      deletionPreview.legacyEquipmentReferenceCount > 0
    ) return
    if (!window.confirm(
      "Êtes-vous sûr de vouloir supprimer définitivement ce modèle ? Cette action est irréversible.",
    )) return

    setDeletingModel(true)
    try {
      const result = await deleteStockModel(modelToDelete.id)
      if (result?.error) {
        toast.error(result.error)
        await refreshDeletionPreview(modelToDelete.id)
        return
      }

      toast.success("Modèle supprimé.")
      setModelToDelete(null)
      setDeletionPreview(null)
      router.refresh()
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Impossible de supprimer le modèle.")
    } finally {
      setDeletingModel(false)
    }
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
                <th className="min-w-[88px] px-4 py-3 text-right">Actions</th>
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
                    <DropdownMenu>
                      <DropdownMenuTrigger asChild>
                        <Button
                          variant="outline"
                          size="sm"
                          className="h-8 w-8 p-0"
                          aria-label={`Actions pour ${model.name}`}
                        >
                          <Ellipsis className="size-4" />
                          <span className="sr-only">Actions</span>
                        </Button>
                      </DropdownMenuTrigger>
                      <DropdownMenuContent align="end" className="w-48">
                        {isAdmin && (
                          <DropdownMenuItem asChild>
                            <StockEditDialog model={model} onSuccess={() => window.location.reload()} />
                          </DropdownMenuItem>
                        )}
                        <DropdownMenuItem asChild>
                          <Link href={`/dashboard/stock/equipments?model=${model.id}`}>
                            <Eye className="size-4" />
                            Voir
                          </Link>
                        </DropdownMenuItem>
                        {isAdmin && (
                          <>
                            <DropdownMenuSeparator />
                            <DropdownMenuItem
                              onSelect={() => setModelToToggle(model)}
                              disabled={isPending}
                            >
                              {model.is_active
                                ? <Archive className="size-4" />
                                : <ArchiveRestore className="size-4" />}
                              {model.is_active ? "Archiver" : "Réactiver"}
                            </DropdownMenuItem>
                            <DropdownMenuItem
                              variant="destructive"
                              onSelect={() => void openDeletionPreview(model)}
                              disabled={loadingPreview || deletingModel}
                            >
                              <Trash2 className="size-4" />
                              Supprimer
                            </DropdownMenuItem>
                          </>
                        )}
                      </DropdownMenuContent>
                    </DropdownMenu>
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

      <Dialog
        open={modelToDelete !== null}
        onOpenChange={(open) => {
          if (!open && !deletingAssignment && !deletingModel) {
            setModelToDelete(null)
            setDeletionPreview(null)
            setAssignmentToDelete(null)
          }
        }}
      >
        <DialogContent className="flex max-h-[calc(100vh-2rem)] w-[calc(100vw-2rem)] max-w-none flex-col overflow-hidden sm:max-w-6xl">
          <DialogHeader className="shrink-0">
            <DialogTitle>Suppression du modèle</DialogTitle>
            <DialogDescription>
              {deletionPreview
                ? `${deletionPreview.model.name} · ${deletionPreview.model.categoryName || "Catégorie non renseignée"}`
                : modelToDelete?.name}
            </DialogDescription>
          </DialogHeader>

          <div className="min-h-0 min-w-0 flex-1 space-y-4 overflow-y-auto p-4 sm:p-5">
            {loadingPreview ? (
              <div className="flex items-center justify-center gap-2 py-10 text-sm text-slate-500">
                <Loader2 className="size-4 animate-spin" /> Chargement des attributions et dépendances…
              </div>
            ) : previewError ? (
              <p role="alert" className="rounded-lg border border-red-200 bg-red-50 p-4 text-sm text-red-800">
                {previewError}
              </p>
            ) : deletionPreview ? (
              <>
                <div className="grid gap-3 sm:grid-cols-3">
                  <div className="rounded-lg border p-3">
                    <p className="text-xs text-slate-500">Attributions totales</p>
                    <p className="mt-1 text-xl font-semibold">{deletionPreview.assignments.length}</p>
                  </div>
                  <div className="rounded-lg border p-3">
                    <p className="text-xs text-slate-500">Actives</p>
                    <p className="mt-1 text-xl font-semibold text-emerald-700">
                      {deletionPreview.assignments.filter((item) => item.isActive).length}
                    </p>
                  </div>
                  <div className="rounded-lg border p-3">
                    <p className="text-xs text-slate-500">Archivées / terminées</p>
                    <p className="mt-1 text-xl font-semibold text-slate-700">
                      {deletionPreview.assignments.filter((item) => !item.isActive).length}
                    </p>
                  </div>
                </div>

                {deletionPreview.assignments.length > 0 ? (
                  <>
                    <p className="rounded-lg border border-amber-200 bg-amber-50 p-3 text-sm text-amber-900">
                      Ce modèle ne peut pas être supprimé tant que des attributions actives ou archivées lui sont associées. Veuillez supprimer toutes les attributions avant de continuer.
                      <span className="mt-1 block font-semibold">
                        {deletionPreview.assignments.length} attribution{deletionPreview.assignments.length > 1 ? "s" : ""} restante{deletionPreview.assignments.length > 1 ? "s" : ""}.
                      </span>
                    </p>
                    <div className="overflow-x-auto rounded-lg border">
                      <table className="w-full min-w-[900px] text-sm">
                        <thead className="bg-slate-50 text-left text-xs uppercase text-slate-500">
                          <tr>
                            <th className="px-3 py-3">Collaborateur</th>
                            <th className="px-3 py-3">Matériel</th>
                            <th className="px-3 py-3">Identifiant matériel</th>
                            <th className="px-3 py-3">Date d’attribution</th>
                            <th className="px-3 py-3">Statut</th>
                            <th className="px-3 py-3 text-right">Actions</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y">
                          {deletionPreview.assignments.map((assignment) => {
                            const identifiers = [
                              assignment.equipmentNumber ? `Équipement ${assignment.equipmentNumber}` : null,
                              assignment.serialNumber,
                              assignment.imei1 ? `IMEI ${assignment.imei1}` : null,
                              assignment.imei2 ? `IMEI ${assignment.imei2}` : null,
                            ].filter(Boolean)
                            return (
                              <tr key={assignment.id}>
                                <td className="px-3 py-3">{assignment.fullName || "Collaborateur inconnu"}</td>
                                <td className="px-3 py-3">{deletionPreview.model.name}</td>
                                <td className="px-3 py-3">{identifiers.join(" · ") || "—"}</td>
                                <td className="px-3 py-3">{assignment.assignedDate}</td>
                                <td className="px-3 py-3">
                                  <Badge
                                    variant="outline"
                                    className={assignment.isActive
                                      ? "border-emerald-200 bg-emerald-50 text-emerald-700"
                                      : "border-slate-200 bg-slate-50 text-slate-600"}
                                  >
                                    {assignment.isActive ? "Active" : "Archivée"}
                                  </Badge>
                                </td>
                                <td className="px-3 py-3 text-right">
                                  <Button
                                    type="button"
                                    size="sm"
                                    variant="destructive"
                                    disabled={
                                      deletingAssignment ||
                                      deletingModel ||
                                      (assignment.isActive && !assignment.equipmentId) ||
                                      assignment.requiresReconciliation
                                    }
                                    onClick={() => {
                                      setPhysicalReturnConfirmed(false)
                                      setReturnCondition("")
                                      setReturnStatus("")
                                      setAssignmentToDelete(assignment)
                                    }}
                                  >
                                    Supprimer
                                  </Button>
                                  {assignment.isActive && !assignment.equipmentId && (
                                    <p className="mt-1 text-xs text-amber-700">Rapprochement matériel requis</p>
                                  )}
                                  {assignment.requiresReconciliation && (
                                    <p className="mt-1 text-xs text-amber-700">
                                      Restitution physique / rapprochement requis
                                    </p>
                                  )}
                                </td>
                              </tr>
                            )
                          })}
                        </tbody>
                      </table>
                    </div>
                  </>
                ) : (
                  <p className="rounded-lg border border-slate-200 bg-slate-50 p-4 text-sm text-slate-700">
                    Aucune attribution active ou archivée n’est associée à ce modèle.
                  </p>
                )}

                {(deletionPreview.physicalEquipmentCount > 0 ||
                  deletionPreview.legacyEquipmentReferenceCount > 0) && (
                  <div className="space-y-3 rounded-lg border border-amber-200 bg-amber-50 p-3 text-sm text-amber-900">
                    <p>
                      Suppression bloquée : {deletionPreview.physicalEquipmentCount} équipement(s) physique(s)
                      et {deletionPreview.legacyEquipmentReferenceCount} référence(s) d’équipement historique
                      restent liés à ce modèle. Aucun équipement ni mouvement ne sera supprimé automatiquement.
                    </p>
                    {deletionPreview.physicalEquipments.length > 0 && (
                      <div className="overflow-x-auto rounded-md border border-amber-200 bg-white">
                        <table className="w-full min-w-[720px] text-left text-xs">
                          <thead className="bg-amber-100 uppercase text-amber-900">
                            <tr>
                              <th className="px-3 py-2">N° équipement</th>
                              <th className="px-3 py-2">N° série / IMEI</th>
                              <th className="px-3 py-2">Statut</th>
                              <th className="px-3 py-2">Emplacement</th>
                              <th className="px-3 py-2">Référence au modèle</th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-amber-100">
                            {deletionPreview.physicalEquipments.map((equipment) => (
                              <tr key={equipment.id}>
                                <td className="px-3 py-2">{equipment.equipmentNumber || "—"}</td>
                                <td className="px-3 py-2">
                                  {[
                                    equipment.serialNumber,
                                    equipment.imei1 ? `IMEI ${equipment.imei1}` : null,
                                    equipment.imei2 ? `IMEI ${equipment.imei2}` : null,
                                  ].filter(Boolean).join(" · ") || "—"}
                                </td>
                                <td className="px-3 py-2">{equipment.operationalStatus}</td>
                                <td className="px-3 py-2">{equipment.location || "—"}</td>
                                <td className="px-3 py-2">
                                  {equipment.references.map((reference) =>
                                    reference === "current_model" ? "Modèle courant" : "Référence historique",
                                  ).join(" · ")}
                                </td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    )}
                    <p className="text-xs">
                      Proposition à valider : conserver ce modèle archivé, ou définir un modèle cible compatible,
                      puis réaliser un transfert transactionnel avec journal immuable des références avant/après.
                      Les mouvements et documents restent conservés ; toute référence historique ne serait modifiée
                      qu’après validation métier. Aucun transfert ni détachement n’est effectué ici.
                    </p>
                  </div>
                )}
              </>
            ) : null}
          </div>

          <DialogFooter className="shrink-0">
            <Button
              type="button"
              variant="outline"
              onClick={() => setModelToDelete(null)}
              disabled={deletingAssignment || deletingModel}
            >
              Fermer
            </Button>
            <Button
              type="button"
              variant="destructive"
              onClick={() => void confirmModelDeletion()}
              disabled={
                !deletionPreview ||
                loadingPreview ||
                deletingModel ||
                deletingAssignment ||
                deletionPreview.assignments.length > 0 ||
                deletionPreview.physicalEquipmentCount > 0 ||
                deletionPreview.legacyEquipmentReferenceCount > 0
              }
            >
              {deletingModel ? <Loader2 className="size-4 animate-spin" /> : <Trash2 className="size-4" />}
              {deletingModel ? "Suppression…" : "Supprimer définitivement le modèle"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog
        open={assignmentToDelete !== null}
        onOpenChange={(open) => {
          if (!open && !deletingAssignment) setAssignmentToDelete(null)
        }}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Supprimer définitivement cette attribution ?</DialogTitle>
            <DialogDescription>
              Le collaborateur, les mouvements, les documents et les PDF seront conservés dans l’audit. Seule l’attribution sera retirée des vues opérationnelles.
            </DialogDescription>
          </DialogHeader>
          {assignmentToDelete?.isActive && (
            <div className="space-y-4 p-5">
              <label className="flex items-start gap-2 text-sm text-slate-700">
                <input
                  type="checkbox"
                  checked={physicalReturnConfirmed}
                  onChange={(event) => setPhysicalReturnConfirmed(event.currentTarget.checked)}
                  disabled={deletingAssignment}
                />
                <span>Je confirme que le matériel a été physiquement restitué.</span>
              </label>
              <div className="grid gap-3 sm:grid-cols-2">
                <div className="space-y-1">
                  <label htmlFor="assignment-return-condition" className="text-sm font-medium">Condition au retour</label>
                  <Select value={returnCondition} onValueChange={setReturnCondition}>
                    <SelectTrigger id="assignment-return-condition" className="w-full">
                      <SelectValue placeholder="Choisir la condition" />
                    </SelectTrigger>
                    <SelectContent>
                      {[
                        ["new", "Neuf"],
                        ["excellent", "Excellent"],
                        ["good", "Bon"],
                        ["fair", "Correct"],
                        ["poor", "Médiocre"],
                        ["broken", "Endommagé"],
                      ].map(([value, label]) => (
                        <SelectItem key={value} value={value}>{label}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
                <div className="space-y-1">
                  <label htmlFor="assignment-return-status" className="text-sm font-medium">Statut après retour</label>
                  <Select value={returnStatus} onValueChange={setReturnStatus}>
                    <SelectTrigger id="assignment-return-status" className="w-full">
                      <SelectValue placeholder="Choisir le statut" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="available">Disponible</SelectItem>
                      <SelectItem value="maintenance">Maintenance</SelectItem>
                      <SelectItem value="out_of_service">Hors service</SelectItem>
                      <SelectItem value="retired">Réformé</SelectItem>
                      <SelectItem value="lost">Perdu</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
              </div>
            </div>
          )}
          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              onClick={() => setAssignmentToDelete(null)}
              disabled={deletingAssignment}
            >
              Annuler
            </Button>
            <Button
              type="button"
              variant="destructive"
              onClick={() => void confirmAssignmentDeletion()}
              disabled={deletingAssignment}
            >
              {deletingAssignment ? <Loader2 className="size-4 animate-spin" /> : <Trash2 className="size-4" />}
              {deletingAssignment ? "Suppression…" : "Confirmer la suppression"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  )
}

