"use client"

import { useEffect, useMemo, useState, useTransition } from "react"
import { AlertTriangle, ArrowRightLeft, Link2, Search, Undo2 } from "lucide-react"
import { useRouter } from "next/navigation"
import { toast } from "sonner"

import { reassignEquipmentAction, returnEquipmentAction } from "../stock-actions"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import {
  Dialog,
  DialogBody,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import { Textarea } from "@/components/ui/textarea"
import type { StockAssignmentDetails } from "@/lib/stock-types"
import type { StockEquipmentDetails } from "@/lib/stock-types"
import { matchesAssignmentState } from "@/lib/stock-rules"
import { reconcileStockAssignmentAction } from "./reconciliation-actions"
import { AssignmentDocumentActions } from "./_components/assignment-document-actions"
import EquipmentReportForm from "./_components/equipment-report-form"
import {
  STOCK_TABLE_CELL,
  STOCK_TABLE_CONTAINER,
  STOCK_TABLE_EMPTY,
  STOCK_TABLE_FOOTER,
  STOCK_TABLE_HEADER,
  STOCK_TABLE_ROW,
  STOCK_TABLE_TOOLBAR,
} from "../_components/table-styles"

type UserOption = { id: string; full_name: string; email: string }
type SubsidiaryOption = { id: string; name: string }

export function AssignmentWorkspace({
  assignments,
  users,
  subsidiaries,
  equipments,
  isAdmin,
  canManageDocuments,
  initialState,
}: {
  assignments: StockAssignmentDetails[]
  users: UserOption[]
  subsidiaries: SubsidiaryOption[]
  equipments: StockEquipmentDetails[]
  isAdmin: boolean
  canManageDocuments: boolean
  initialState?: "active" | "available" | "ended" | "unresolved" | "all"
}) {
  const router = useRouter()
  const [query, setQuery] = useState("")
  const [state, setState] = useState(initialState || "active")
  const [selected, setSelected] = useState<StockAssignmentDetails | null>(null)
  const [operation, setOperation] = useState<"return" | "reassign" | null>(null)
  const [reconcileTarget, setReconcileTarget] = useState<StockAssignmentDetails | null>(null)
  const [equipmentQuery, setEquipmentQuery] = useState("")
  const [chosenEquipmentId, setChosenEquipmentId] = useState<string | null>(null)
  const [pending, startTransition] = useTransition()
  useEffect(() => setState(initialState || "active"), [initialState])
  const filtered = useMemo(() => {
    const search = query.trim().toLowerCase()
    return assignments.filter((item) =>
      matchesAssignmentState(item, state) &&
      (!search || [
        item.assignment_number,
        item.collaborator?.full_name,
        item.collaborator?.email,
        item.equipment?.equipment_number,
        item.equipment?.serial_number,
        item.model?.brand,
        item.model?.model,
      ].some((value) => value?.toLowerCase().includes(search)))
    )
  }, [assignments, query, state])

  function submit(formData: FormData) {
    if (!selected || !operation) return
    formData.set("assignment_id", selected.id)
    startTransition(async () => {
      const result = operation === "return"
        ? await returnEquipmentAction(formData)
        : await reassignEquipmentAction(formData)
      if (!result.success) {
        toast.error(result.error)
        return
      }
      if (operation === "reassign" && result.documentStatus !== "ready") {
        toast.warning(
          result.documentMessage ||
            "Réaffectation enregistrée. La génération du PDF doit être relancée depuis l’historique.",
        )
      } else {
        toast.success(
          operation === "return"
            ? "Restitution enregistrée."
            : "Réaffectation enregistrée et PDF généré.",
        )
      }
      setOperation(null)
      setSelected(null)
      router.refresh()
    })
  }

  const unresolvedCount = assignments.filter((item) => item.equipment_id === null).length
  const reconciliationCandidates = useMemo(() => {
    const search = equipmentQuery.trim().toLowerCase()
    return equipments.filter((equipment) => {
      if (!reconcileTarget || equipment.model_id !== reconcileTarget.stock_model_id) return false
      if (reconcileTarget.status === "assigned" && reconcileTarget.ended_at === null && equipment.activeAssignment) return false
      if (reconcileTarget.serial_number && equipment.serial_number &&
          reconcileTarget.serial_number.trim().toLowerCase() !== equipment.serial_number.trim().toLowerCase()) return false
      if (reconcileTarget.imei_1 && equipment.imei_1 && reconcileTarget.imei_1.trim() !== equipment.imei_1.trim()) return false
      if (reconcileTarget.imei_2 && equipment.imei_2 && reconcileTarget.imei_2.trim() !== equipment.imei_2.trim()) return false
      return !search || [
        equipment.equipment_number,
        equipment.serial_number,
        equipment.imei_1,
        equipment.imei_2,
        equipment.model.brand,
        equipment.model.model,
        equipment.model.category?.name,
        equipment.subsidiary?.name,
      ].some((value) => value?.toLowerCase().includes(search))
    })
  }, [equipments, equipmentQuery, reconcileTarget])

  function confirmReconciliation() {
    if (!reconcileTarget || !chosenEquipmentId) return
    startTransition(async () => {
      const result = await reconcileStockAssignmentAction(reconcileTarget.id, chosenEquipmentId)
      if (!result.success) {
        toast.error(result.error)
        return
      }
      toast.success("Rapprochement manuel enregistré.")
      setReconcileTarget(null)
      setChosenEquipmentId(null)
      setEquipmentQuery("")
      router.refresh()
    })
  }

  return (
    <div className="space-y-5">
      {unresolvedCount > 0 && (
        <div className="flex gap-3 rounded-2xl border border-amber-200 bg-amber-50 p-4 text-amber-900">
          <AlertTriangle className="mt-0.5 size-5 shrink-0 text-amber-600" />
          <div>
            <p className="font-semibold">{unresolvedCount} affectations historiques à rapprocher</p>
            <p className="mt-1 text-sm leading-6 text-amber-800">
              Ces lignes sont conservées sans modification. La restitution et la réaffectation
              seront disponibles seulement après leur liaison à un équipement physique validé.
            </p>
          </div>
        </div>
      )}

      <div className={`${STOCK_TABLE_TOOLBAR} md:grid-cols-[1fr_220px]`}>
        <div className="relative">
          <Search className="absolute left-3 top-1/2 size-4 -translate-y-1/2 text-slate-400" />
          <Input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Collaborateur, série, modèle, numéro d’attribution…" className="pl-9" />
        </div>
        <Select
          value={state}
          onValueChange={(value) => {
            const nextState = value as typeof state
            setState(nextState)
            const params = new URLSearchParams(window.location.search)
            if (nextState === "active") params.delete("state")
            else params.set("state", nextState)
            const nextUrl = params.size ? `${window.location.pathname}?${params}` : window.location.pathname
            window.history.replaceState(null, "", nextUrl)
          }}
        >
          <SelectTrigger><SelectValue /></SelectTrigger>
          <SelectContent>
            <SelectItem value="active">Actives</SelectItem>
            <SelectItem value="available">Disponibles</SelectItem>
            <SelectItem value="ended">Terminées</SelectItem>
            <SelectItem value="unresolved">À rapprocher</SelectItem>
            <SelectItem value="all">Toutes</SelectItem>
          </SelectContent>
        </Select>
      </div>

      {canManageDocuments && (
        <div className="flex justify-end">
          <EquipmentReportForm />
        </div>
      )}

      <div className={STOCK_TABLE_CONTAINER}>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[1300px] text-sm">
            <thead className={STOCK_TABLE_HEADER}>
              <tr>
                <th className="px-4 py-3">Attribution</th>
                <th className="px-4 py-3">Équipement</th>
                <th className="px-4 py-3">Collaborateur</th>
                <th className="px-4 py-3">Période</th>
                <th className="px-4 py-3">Rapprochement</th>
                <th className="px-4 py-3">Statut</th>
                <th className="px-4 py-3">Document</th>
                <th className="px-4 py-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filtered.map((item) => (
                <tr key={item.id} className={STOCK_TABLE_ROW}>
                  <td className={STOCK_TABLE_CELL}>
                    <p className="font-semibold text-slate-950">{item.assignment_number}</p>
                    <p className="mt-1 text-xs text-slate-500">{new Date(item.created_at).toLocaleDateString("fr-FR")}</p>
                  </td>
                  <td className="px-4 py-4">
                    <p className="font-medium text-slate-800">{item.model ? `${item.model.brand} · ${item.model.model}` : "Modèle introuvable"}</p>
                    <p className="mt-1 font-mono text-xs text-slate-500">
                      {item.equipment?.equipment_number || item.equipment?.serial_number || item.serial_number || "Non identifié"}
                    </p>
                  </td>
                  <td className="px-4 py-4">
                    <p className="font-medium">{item.collaborator?.full_name || "Collaborateur introuvable"}</p>
                    <p className="mt-1 text-xs text-slate-500">{item.collaborator?.email || item.user_id}</p>
                  </td>
                  <td className="px-4 py-4">
                    <p>{new Date(item.assigned_date).toLocaleDateString("fr-FR")}</p>
                    <p className="mt-1 text-xs text-slate-500">
                      {item.returned_date ? `Fin : ${new Date(item.returned_date).toLocaleDateString("fr-FR")}` : "Sans date de fin"}
                    </p>
                  </td>
                  <td className="px-4 py-4">
                    {item.equipment_id
                      ? <Badge variant="outline" className="border-emerald-200 bg-emerald-50 text-emerald-700">Équipement lié</Badge>
                      : <Badge variant="outline" className="border-amber-200 bg-amber-50 text-amber-800">Historique à rapprocher</Badge>}
                  </td>
                  <td className="px-4 py-4">
                    <Badge variant="outline" className={item.status === "assigned" && item.ended_at === null ? "border-blue-200 bg-blue-50 text-blue-700" : ""}>
                      {item.status === "assigned" && item.ended_at === null ? "Active" : item.status}
                    </Badge>
                  </td>
                  <td className="px-4 py-4">
                    {item.equipment_id ? (
                      <AssignmentDocumentActions
                        assignmentId={item.id}
                        document={item.document}
                        schemaAvailable={item.documentSchemaAvailable}
                        canManageDocuments={canManageDocuments}
                      />
                    ) : <span className="text-xs text-slate-400">Sans équipement physique</span>}
                  </td>
                  <td className="px-4 py-4 text-right">
                    {isAdmin && item.equipment_id === null ? (
                      <Button variant="outline" size="sm" onClick={() => { setReconcileTarget(item); setChosenEquipmentId(null); setEquipmentQuery("") }}>
                        <Link2 className="size-4" /> Rapprocher
                      </Button>
                    ) : isAdmin && item.equipment_id && item.ended_at === null ? (
                      <div className="flex justify-end gap-1">
                        <Button variant="ghost" size="sm" onClick={() => { setSelected(item); setOperation("return") }}>
                          <Undo2 className="size-4" /> Restituer
                        </Button>
                        <Button variant="ghost" size="sm" onClick={() => { setSelected(item); setOperation("reassign") }}>
                          <ArrowRightLeft className="size-4" /> Réaffecter
                        </Button>
                      </div>
                    ) : <span className="text-xs text-slate-400">Lecture seule</span>}
                  </td>
                </tr>
              ))}
              {filtered.length === 0 && (
                <tr><td colSpan={8} className={STOCK_TABLE_EMPTY}>Aucune affectation ne correspond aux filtres.</td></tr>
              )}
            </tbody>
          </table>
        </div>
        <div className={STOCK_TABLE_FOOTER}>{filtered.length} affectation(s)</div>
      </div>

      <Dialog open={operation !== null} onOpenChange={(open) => !open && setOperation(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{operation === "return" ? "Restituer l’équipement" : "Réaffecter l’équipement"}</DialogTitle>
            <DialogDescription>{selected?.assignment_number}</DialogDescription>
          </DialogHeader>
          <form action={submit}>
            <DialogBody className="space-y-4">
              {operation === "return" ? (
                <>
                  <div className="space-y-2"><Label>État constaté *</Label>
                    <Select name="return_condition" required><SelectTrigger><SelectValue placeholder="Sélectionner" /></SelectTrigger><SelectContent><SelectItem value="new">Neuf</SelectItem><SelectItem value="excellent">Excellent</SelectItem><SelectItem value="good">Bon</SelectItem><SelectItem value="fair">Correct</SelectItem><SelectItem value="poor">Mauvais</SelectItem><SelectItem value="broken">Cassé</SelectItem></SelectContent></Select>
                  </div>
                  <div className="space-y-2"><Label>Statut après restitution *</Label>
                    <Select name="new_status" required defaultValue="maintenance"><SelectTrigger /><SelectContent><SelectItem value="available">Disponible</SelectItem><SelectItem value="maintenance">Maintenance</SelectItem><SelectItem value="out_of_service">Hors service</SelectItem><SelectItem value="retired">Réformé</SelectItem><SelectItem value="lost">Perdu</SelectItem></SelectContent></Select>
                  </div>
                </>
              ) : (
                <>
                  <div className="space-y-2"><Label>Nouveau collaborateur *</Label>
                    <Select name="collaborator_id" required><SelectTrigger><SelectValue placeholder="Sélectionner" /></SelectTrigger><SelectContent>{users.map((user) => <SelectItem key={user.id} value={user.id}>{user.full_name} · {user.email}</SelectItem>)}</SelectContent></Select>
                  </div>
                  <div className="space-y-2"><Label>Nouvelle filiale *</Label>
                    <Select name="subsidiary_id" required><SelectTrigger><SelectValue placeholder="Sélectionner" /></SelectTrigger><SelectContent>{subsidiaries.map((item) => <SelectItem key={item.id} value={item.id}>{item.name}</SelectItem>)}</SelectContent></Select>
                  </div>
                </>
              )}
              <div className="space-y-2"><Label>Emplacement</Label><Input name="location" /></div>
              <div className="space-y-2"><Label>Commentaire / motif</Label><Textarea name="comment" /></div>
            </DialogBody>
            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setOperation(null)}>Annuler</Button>
              <Button type="submit" disabled={pending}>{pending ? "Traitement…" : "Confirmer"}</Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      <Dialog open={reconcileTarget !== null} onOpenChange={(open) => { if (!open) { setReconcileTarget(null); setChosenEquipmentId(null) } }}>
        <DialogContent className="max-w-3xl">
          <DialogHeader>
            <DialogTitle>Rapprocher une affectation historique</DialogTitle>
            <DialogDescription>La liaison sera enregistrée uniquement après votre confirmation. Les données historiques ne seront pas remplacées.</DialogDescription>
          </DialogHeader>
          {reconcileTarget && (
            <DialogBody className="space-y-4">
              <div className="grid gap-3 rounded-xl border border-slate-200 bg-slate-50 p-4 sm:grid-cols-2">
                <div><p className="text-xs text-slate-500">Affectation</p><p className="font-semibold">{reconcileTarget.assignment_number}</p></div>
                <div><p className="text-xs text-slate-500">Collaborateur historique</p><p className="font-semibold">{reconcileTarget.collaborator?.full_name || "Inconnu"}</p></div>
                <div><p className="text-xs text-slate-500">Modèle</p><p className="font-semibold">{reconcileTarget.model ? `${reconcileTarget.model.brand} · ${reconcileTarget.model.model}` : "Inconnu"}</p></div>
                <div><p className="text-xs text-slate-500">Catégorie</p><p className="font-semibold">{reconcileTarget.model?.category?.name || "Non renseignée"}</p></div>
                <div><p className="text-xs text-slate-500">Série / IMEI</p><p className="font-mono text-sm">{[reconcileTarget.serial_number, reconcileTarget.imei_1, reconcileTarget.imei_2].filter(Boolean).join(" · ") || "Non renseignés"}</p></div>
                <div><p className="text-xs text-slate-500">Filiale historique</p><p className="font-semibold">{reconcileTarget.subsidiary || "Non renseignée"}</p></div>
              </div>
              <div className="relative"><Search className="absolute left-3 top-1/2 size-4 -translate-y-1/2 text-slate-400" /><Input value={equipmentQuery} onChange={(event) => setEquipmentQuery(event.target.value)} placeholder="Rechercher un équipement physique existant…" className="pl-9" /></div>
              <div className="max-h-64 space-y-2 overflow-y-auto">
                {reconciliationCandidates.map((equipment) => (
                  <button key={equipment.id} type="button" onClick={() => setChosenEquipmentId(equipment.id)} className={`w-full rounded-xl border p-3 text-left ${chosenEquipmentId === equipment.id ? "border-blue-500 bg-blue-50" : "border-slate-200 hover:bg-slate-50"}`}>
                    <div className="flex flex-wrap items-center justify-between gap-2"><span className="font-semibold">{equipment.equipment_number || equipment.serial_number || equipment.id}</span><Badge variant="outline">{equipment.operational_status}</Badge></div>
                    <p className="mt-1 text-sm text-slate-600">{equipment.model.brand} · {equipment.model.model} · {equipment.model.category?.name || "Catégorie inconnue"}</p>
                    <p className="mt-1 text-xs text-slate-500">Série : {equipment.serial_number || "—"} · IMEI : {[equipment.imei_1, equipment.imei_2].filter(Boolean).join(" / ") || "—"} · Filiale : {equipment.subsidiary?.name || "—"}</p>
                  </button>
                ))}
                {reconciliationCandidates.length === 0 && <p className="rounded-xl bg-slate-50 p-4 text-sm text-slate-500">Aucun équipement existant compatible avec ce modèle et ces identifiants. Aucun équipement ne sera créé automatiquement.</p>}
              </div>
              {chosenEquipmentId && <p className="rounded-lg border border-amber-200 bg-amber-50 p-3 text-sm text-amber-900">Confirmez que l’équipement sélectionné correspond réellement à l’affectation {reconcileTarget.assignment_number}. Cette liaison sera tracée et ne modifie pas les dates, le collaborateur ni les autres valeurs historiques.</p>}
            </DialogBody>
          )}
          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => { setReconcileTarget(null); setChosenEquipmentId(null) }}>Annuler</Button>
            <Button type="button" disabled={!chosenEquipmentId || pending} onClick={confirmReconciliation}>{pending ? "Enregistrement…" : "Confirmer le rapprochement"}</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  )
}

