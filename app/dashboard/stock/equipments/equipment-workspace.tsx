"use client"

import { useEffect, useMemo, useState, useTransition } from "react"
import Link from "next/link"
import { useRouter } from "next/navigation"
import {
  AlertTriangle,
  CheckCircle2,
  Eye,
  History,
  PackagePlus,
  Pencil,
  Search,
  UserPlus,
} from "lucide-react"
import { toast } from "sonner"

import { assignEquipmentAction, createEquipmentAction, updateEquipmentAction } from "../stock-actions"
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
import type { StockEquipmentDetails } from "@/lib/stock-types"
import { canAssignEquipment, getEffectiveEquipmentStatus } from "@/lib/stock-rules"
import {
  STOCK_TABLE_CELL,
  STOCK_TABLE_CONTAINER,
  STOCK_TABLE_EMPTY,
  STOCK_TABLE_FOOTER,
  STOCK_TABLE_HEADER,
  STOCK_TABLE_ROW,
  STOCK_TABLE_TOOLBAR,
} from "../_components/table-styles"

type Reference = {
  models: Array<{ id: string; name: string; brand: string; model: string }>
  categories: Array<{ id: string; name: string }>
  subsidiaries: Array<{ id: string; name: string }>
  users: Array<{ id: string; full_name: string; email: string; subsidiary: string }>
}

const STATUS_LABELS: Record<string, string> = {
  unconfirmed: "À confirmer",
  available: "Disponible",
  assigned: "Attribué",
  maintenance: "Maintenance",
  out_of_service: "Hors service",
  retired: "Réformé",
  lost: "Perdu",
}

const CONDITION_LABELS: Record<string, string> = {
  new: "Neuf",
  excellent: "Excellent",
  good: "Bon",
  fair: "Correct",
  poor: "Mauvais",
  broken: "Cassé",
}

function isActuallyAvailable(item: StockEquipmentDetails) {
  return canAssignEquipment(item, new Set(item.activeAssignment ? [item.id] : []))
}

function displayStatus(item: StockEquipmentDetails) {
  const status = getEffectiveEquipmentStatus(
    item,
    new Set(item.activeAssignment ? [item.id] : []),
  )
  return STATUS_LABELS[status] || status
}

function statusClass(status: string, available: boolean) {
  if (status === "available") return available
    ? "border-emerald-200 bg-emerald-50 text-emerald-700"
    : "border-amber-200 bg-amber-50 text-amber-800"
  if (status === "assigned") return "border-blue-200 bg-blue-50 text-blue-700"
  if (status === "maintenance") return "border-amber-200 bg-amber-50 text-amber-800"
  if (status === "lost" || status === "out_of_service" || status === "retired") {
    return "border-red-200 bg-red-50 text-red-700"
  }
  return "border-slate-200 bg-slate-50 text-slate-600"
}

export function EquipmentWorkspace({
  equipment,
  references,
  isAdmin,
  initialModelId,
  initialStatus,
}: {
  equipment: StockEquipmentDetails[]
  references: Reference
  isAdmin: boolean
  initialModelId?: string
  initialStatus?: string
}) {
  const router = useRouter()
  const [query, setQuery] = useState("")
  const [modelFilter, setModelFilter] = useState(initialModelId || "all")
  const [statusFilter, setStatusFilter] = useState(initialStatus || "all")
  const [categoryFilter, setCategoryFilter] = useState("all")
  const [createOpen, setCreateOpen] = useState(false)
  const [editOpen, setEditOpen] = useState(false)
  const [detailsOpen, setDetailsOpen] = useState(false)
  const [assignOpen, setAssignOpen] = useState(false)
  const [selected, setSelected] = useState<StockEquipmentDetails | null>(null)
  const [pending, startTransition] = useTransition()
  useEffect(() => setModelFilter(initialModelId || "all"), [initialModelId])
  useEffect(() => setStatusFilter(initialStatus || "all"), [initialStatus])

  const filtered = useMemo(() => {
    const search = query.trim().toLowerCase()
    return equipment.filter((item) =>
      (!search || [
        item.equipment_number,
        item.serial_number,
        item.imei_1,
        item.imei_2,
        item.model.brand,
        item.model.model,
        item.activeAssignment?.collaborator?.full_name,
      ].some((value) => value?.toLowerCase().includes(search))) &&
      (modelFilter === "all" || item.model_id === modelFilter) &&
      (statusFilter === "all" || (statusFilter === "available"
        ? isActuallyAvailable(item)
        : getEffectiveEquipmentStatus(
            item,
            new Set(item.activeAssignment ? [item.id] : []),
          ) === statusFilter)) &&
      (categoryFilter === "all" || item.model.category?.name === categoryFilter)
    )
  }, [categoryFilter, equipment, modelFilter, query, statusFilter])
  const assignedCount = equipment.filter((item) =>
    item.operational_status === "assigned" || item.activeAssignment !== null
  ).length
  const availableCount = equipment.filter(isActuallyAvailable).length
  const unavailableCount = equipment.length - assignedCount - availableCount

  function submitCreate(formData: FormData) {
    startTransition(async () => {
      const result = await createEquipmentAction(formData)
      if (!result.success) {
        toast.error(result.error)
        return
      }
      toast.success("Équipement créé avec son mouvement d’entrée.")
      setCreateOpen(false)
      router.refresh()
    })
  }

  function submitAssign(formData: FormData) {
    if (!selected) return
    formData.set("equipment_id", selected.id)
    startTransition(async () => {
      const result = await assignEquipmentAction(formData)
      if (!result.success) {
        toast.error(result.error)
        return
      }
      if (result.documentStatus === "ready") {
        toast.success("Équipement attribué. La fiche PDF est disponible dans l’historique.")
      } else {
        toast.warning(
          result.documentMessage ||
            "Équipement attribué. La génération du PDF doit être relancée depuis l’historique.",
        )
      }
      setAssignOpen(false)
      setSelected(null)
      router.refresh()
    })
  }

  function submitEdit(formData: FormData) {
    if (!selected) return
    formData.set("equipment_id", selected.id)
    startTransition(async () => {
      const result = await updateEquipmentAction(formData)
      if (!result.success) {
        toast.error(result.error)
        return
      }
      toast.success("Équipement modifié et historisé.")
      setEditOpen(false)
      setSelected(null)
      router.refresh()
    })
  }

  return (
    <div className="space-y-5">
      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        {[
          { label: "Quantité totale", value: equipment.length, style: "text-slate-950" },
          { label: "Disponible", value: availableCount, style: "text-emerald-700" },
          { label: "Affecté", value: assignedCount, style: "text-blue-700" },
          { label: "Indisponible", value: unavailableCount, style: "text-amber-700" },
        ].map((metric) => (
          <div key={metric.label} className="rounded-xl border border-slate-200 bg-white p-4">
            <p className="text-sm font-medium text-slate-600">{metric.label}</p>
            <p className={`mt-2 text-2xl font-semibold tabular-nums ${metric.style}`}>{metric.value}</p>
          </div>
        ))}
      </div>
      <div className={`${STOCK_TABLE_TOOLBAR} lg:grid-cols-[1fr_220px_180px_180px_auto]`}>
        <div className="relative">
          <Search className="absolute left-3 top-1/2 size-4 -translate-y-1/2 text-slate-400" />
          <Input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Inventaire, série, IMEI, collaborateur…" className="pl-9" />
        </div>
        <Select
          value={modelFilter}
          onValueChange={(value) => {
            setModelFilter(value)
            const params = new URLSearchParams(window.location.search)
            if (value === "all") params.delete("model")
            else params.set("model", value)
            const nextUrl = params.size ? `${window.location.pathname}?${params}` : window.location.pathname
            window.history.replaceState(null, "", nextUrl)
          }}
        >
          <SelectTrigger><SelectValue placeholder="Modèle" /></SelectTrigger>
          <SelectContent>
            <SelectItem value="all">Tous les modèles</SelectItem>
            {references.models.map((model) => (
              <SelectItem key={model.id} value={model.id}>{model.brand} · {model.model}</SelectItem>
            ))}
          </SelectContent>
        </Select>
        <Select value={categoryFilter} onValueChange={setCategoryFilter}>
          <SelectTrigger><SelectValue placeholder="Catégorie" /></SelectTrigger>
          <SelectContent>
            <SelectItem value="all">Toutes catégories</SelectItem>
            {references.categories.map((category) => <SelectItem key={category.id} value={category.name}>{category.name}</SelectItem>)}
          </SelectContent>
        </Select>
        <Select
          value={statusFilter}
          onValueChange={(value) => {
            setStatusFilter(value)
            const params = new URLSearchParams(window.location.search)
            if (value === "all") params.delete("status")
            else params.set("status", value)
            const nextUrl = params.size ? `${window.location.pathname}?${params}` : window.location.pathname
            window.history.replaceState(null, "", nextUrl)
          }}
        >
          <SelectTrigger><SelectValue placeholder="Statut" /></SelectTrigger>
          <SelectContent>
            <SelectItem value="all">Tous statuts</SelectItem>
            {Object.entries(STATUS_LABELS).map(([value, label]) => <SelectItem key={value} value={value}>{label}</SelectItem>)}
          </SelectContent>
        </Select>
        {isAdmin && (
          <Button onClick={() => setCreateOpen(true)}>
            <PackagePlus className="size-4" /> Ajouter
          </Button>
        )}
      </div>

      <div className={STOCK_TABLE_CONTAINER}>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[1050px] text-sm">
            <thead className={STOCK_TABLE_HEADER}>
              <tr>
                <th className="px-4 py-3">Équipement</th>
                <th className="px-4 py-3">Modèle</th>
                <th className="px-4 py-3">Localisation</th>
                <th className="px-4 py-3">État</th>
                <th className="px-4 py-3">Statut</th>
                <th className="px-4 py-3">Affectation</th>
                <th className="px-4 py-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filtered.map((item) => (
                <tr key={item.id} className={STOCK_TABLE_ROW}>
                  <td className={STOCK_TABLE_CELL}>
                    <p className="font-semibold text-slate-950">{item.equipment_number || item.id.slice(0, 8)}</p>
                    <p className="mt-1 font-mono text-xs text-slate-500">{item.serial_number || "Série non renseignée"}</p>
                  </td>
                  <td className="px-4 py-4">
                    <p className="font-medium text-slate-800">{item.model.brand} · {item.model.model}</p>
                    <p className="mt-1 text-xs text-slate-500">{item.model.category?.name || "—"}</p>
                  </td>
                  <td className="px-4 py-4">
                    <p>{item.subsidiary?.name || "Filiale non confirmée"}</p>
                    <p className="mt-1 text-xs text-slate-500">{item.location || "Emplacement non renseigné"}</p>
                  </td>
                  <td className="px-4 py-4">
                    <Badge variant="outline">{item.asset_condition ? CONDITION_LABELS[item.asset_condition] : "Non évalué"}</Badge>
                  </td>
                  <td className="px-4 py-4">
                    <Badge
                      variant="outline"
                      className={statusClass(
                        getEffectiveEquipmentStatus(
                          item,
                          new Set(item.activeAssignment ? [item.id] : []),
                        ),
                        isActuallyAvailable(item),
                      )}
                    >
                      {displayStatus(item)}
                    </Badge>
                  </td>
                  <td className="px-4 py-4">
                    {item.activeAssignment?.collaborator ? (
                      <div>
                        <p className="font-medium text-slate-800">{item.activeAssignment.collaborator.full_name}</p>
                        <p className="mt-1 text-xs text-slate-500">{item.activeAssignment.collaborator.email}</p>
                      </div>
                    ) : <span className="text-slate-400">Non attribué</span>}
                  </td>
                  <td className="px-4 py-4 text-right">
                    <div className="flex justify-end gap-1">
                      {isAdmin && isActuallyAvailable(item) && (
                        <Button variant="ghost" size="sm" onClick={() => { setSelected(item); setAssignOpen(true) }}>
                          <UserPlus className="size-4" /> Attribuer
                        </Button>
                      )}
                      {isAdmin && (
                        <Button variant="ghost" size="sm" onClick={() => { setSelected(item); setEditOpen(true) }}>
                          <Pencil className="size-4" /> Modifier
                        </Button>
                      )}
                      <Button variant="ghost" size="sm" onClick={() => { setSelected(item); setDetailsOpen(true) }}>
                        <Eye className="size-4" /> Détails
                      </Button>
                      <Button asChild variant="ghost" size="sm">
                        <Link href={`/dashboard/stock/history?equipment=${item.id}`}>
                          <History className="size-4" /> Historique
                        </Link>
                      </Button>
                    </div>
                  </td>
                </tr>
              ))}
              {filtered.length === 0 && (
                <tr>
                  <td colSpan={7} className={STOCK_TABLE_EMPTY}>
                    <PackagePlus className="mx-auto mb-3 size-9 text-slate-300" />
                    <p className="font-medium text-slate-700">Aucun équipement physique ne correspond</p>
                    <p className="mt-1 text-sm text-slate-500">
                      Les affectations historiques ne sont pas converties automatiquement et restent à rapprocher manuellement.
                    </p>
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
        <div className={STOCK_TABLE_FOOTER}>{filtered.length} équipement(s)</div>
      </div>

      <Dialog open={createOpen} onOpenChange={setCreateOpen}>
        <DialogContent className="max-w-2xl">
          <DialogHeader>
            <DialogTitle>Créer un équipement physique</DialogTitle>
            <DialogDescription>La création déclenche atomiquement une entrée en stock et un journal d’audit.</DialogDescription>
          </DialogHeader>
          <form action={submitCreate}>
            <DialogBody className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-2 sm:col-span-2">
                <Label>Modèle *</Label>
                <Select name="model_id" required>
                  <SelectTrigger><SelectValue placeholder="Sélectionner un modèle" /></SelectTrigger>
                  <SelectContent>{references.models.map((model) => <SelectItem key={model.id} value={model.id}>{model.brand} · {model.model}</SelectItem>)}</SelectContent>
                </Select>
              </div>
              <div className="space-y-2"><Label>Numéro d’inventaire</Label><Input name="equipment_number" /></div>
              <div className="space-y-2"><Label>Numéro de série</Label><Input name="serial_number" /></div>
              <div className="space-y-2"><Label>IMEI 1</Label><Input name="imei_1" /></div>
              <div className="space-y-2"><Label>IMEI 2</Label><Input name="imei_2" /></div>
              <div className="space-y-2"><Label>État physique</Label>
                <Select name="asset_condition"><SelectTrigger><SelectValue placeholder="Non évalué" /></SelectTrigger><SelectContent>{Object.entries(CONDITION_LABELS).map(([value, label]) => <SelectItem key={value} value={value}>{label}</SelectItem>)}</SelectContent></Select>
              </div>
              <div className="space-y-2"><Label>Statut opérationnel</Label>
                <Select name="operational_status" defaultValue="unconfirmed"><SelectTrigger /><SelectContent>{Object.entries(STATUS_LABELS).filter(([value]) => value !== "assigned").map(([value, label]) => <SelectItem key={value} value={value}>{label}</SelectItem>)}</SelectContent></Select>
              </div>
              <div className="space-y-2"><Label>Filiale</Label>
                <Select name="subsidiary_id"><SelectTrigger><SelectValue placeholder="À confirmer" /></SelectTrigger><SelectContent>{references.subsidiaries.map((item) => <SelectItem key={item.id} value={item.id}>{item.name}</SelectItem>)}</SelectContent></Select>
              </div>
              <div className="space-y-2"><Label>Emplacement</Label><Input name="location" /></div>
              <div className="space-y-2"><Label>Date d’acquisition</Label><Input type="date" name="acquisition_date" /></div>
              <div className="space-y-2"><Label>Présence confirmée</Label>
                <Select name="presence_confirmed" defaultValue="false"><SelectTrigger /><SelectContent><SelectItem value="false">Non</SelectItem><SelectItem value="true">Oui</SelectItem></SelectContent></Select>
              </div>
              <div className="space-y-2"><Label>Série vérifiée</Label>
                <Select name="serial_verified" defaultValue="false"><SelectTrigger /><SelectContent><SelectItem value="false">Non</SelectItem><SelectItem value="true">Oui</SelectItem></SelectContent></Select>
              </div>
              <div className="space-y-2 sm:col-span-2"><Label>Commentaire</Label><Textarea name="comment" /></div>
              <div className="sm:col-span-2 flex items-start gap-2 rounded-lg bg-amber-50 p-3 text-sm text-amber-800">
                <AlertTriangle className="mt-0.5 size-4 shrink-0" />
                L’opération nécessite l’exécution préalable de la migration transactionnelle. Sinon aucun élément ne sera créé.
              </div>
            </DialogBody>
            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setCreateOpen(false)}>Annuler</Button>
              <Button type="submit" disabled={pending}>{pending ? "Création…" : "Créer l’équipement"}</Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      <Dialog open={assignOpen} onOpenChange={setAssignOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Attribuer l’équipement</DialogTitle>
            <DialogDescription>{selected?.equipment_number || selected?.serial_number}</DialogDescription>
          </DialogHeader>
          <form action={submitAssign}>
            <DialogBody className="space-y-4">
              <div className="space-y-2"><Label>Collaborateur *</Label>
                <Select name="collaborator_id" required><SelectTrigger><SelectValue placeholder="Sélectionner" /></SelectTrigger><SelectContent>{references.users.map((user) => <SelectItem key={user.id} value={user.id}>{user.full_name} · {user.email}</SelectItem>)}</SelectContent></Select>
              </div>
              <div className="space-y-2"><Label>Filiale *</Label>
                <Select name="subsidiary_id" required defaultValue={selected?.subsidiary_id || undefined}><SelectTrigger><SelectValue placeholder="Sélectionner" /></SelectTrigger><SelectContent>{references.subsidiaries.map((item) => <SelectItem key={item.id} value={item.id}>{item.name}</SelectItem>)}</SelectContent></Select>
              </div>
              <div className="space-y-2"><Label>Emplacement</Label><Input name="location" defaultValue={selected?.location || ""} /></div>
              <div className="space-y-2"><Label>Commentaire</Label><Textarea name="comment" /></div>
              <div className="flex items-start gap-2 rounded-lg bg-blue-50 p-3 text-sm text-blue-800">
                <CheckCircle2 className="mt-0.5 size-4 shrink-0" />
                La règle d’une seule affectation active est appliquée par PostgreSQL.
              </div>
            </DialogBody>
            <DialogFooter><Button type="button" variant="outline" onClick={() => setAssignOpen(false)}>Annuler</Button><Button type="submit" disabled={pending}>Confirmer l’attribution</Button></DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      <Dialog open={editOpen} onOpenChange={setEditOpen}>
        <DialogContent className="max-w-2xl">
          <DialogHeader>
            <DialogTitle>Modifier l’équipement</DialogTitle>
            <DialogDescription>{selected?.equipment_number || selected?.serial_number}</DialogDescription>
          </DialogHeader>
          <form action={submitEdit}>
            <DialogBody className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-2"><Label>Numéro d’inventaire</Label><Input name="equipment_number" defaultValue={selected?.equipment_number || ""} /></div>
              <div className="space-y-2"><Label>Numéro de série</Label><Input name="serial_number" defaultValue={selected?.serial_number || ""} /></div>
              <div className="space-y-2"><Label>IMEI 1</Label><Input name="imei_1" defaultValue={selected?.imei_1 || ""} /></div>
              <div className="space-y-2"><Label>IMEI 2</Label><Input name="imei_2" defaultValue={selected?.imei_2 || ""} /></div>
              <div className="space-y-2"><Label>Adresse IP</Label><Input name="ip_address" defaultValue={selected?.ip_address || ""} /></div>
              <div className="space-y-2"><Label>Date d’acquisition</Label><Input type="date" name="acquisition_date" defaultValue={selected?.acquisition_date || ""} /></div>
              <div className="space-y-2"><Label>État physique</Label>
                <Select name="asset_condition" defaultValue={selected?.asset_condition || undefined}><SelectTrigger><SelectValue placeholder="Non évalué" /></SelectTrigger><SelectContent>{Object.entries(CONDITION_LABELS).map(([value, label]) => <SelectItem key={value} value={value}>{label}</SelectItem>)}</SelectContent></Select>
              </div>
              <div className="space-y-2"><Label>Statut opérationnel</Label>
                <Select name="operational_status" defaultValue={selected?.operational_status}><SelectTrigger /><SelectContent>{Object.entries(STATUS_LABELS).map(([value, label]) => <SelectItem key={value} value={value}>{label}</SelectItem>)}</SelectContent></Select>
              </div>
              <div className="space-y-2"><Label>Présence confirmée</Label>
                <Select name="presence_confirmed" defaultValue={selected?.presence_confirmed ? "true" : "false"}><SelectTrigger /><SelectContent><SelectItem value="false">Non</SelectItem><SelectItem value="true">Oui</SelectItem></SelectContent></Select>
              </div>
              <div className="space-y-2"><Label>Série vérifiée</Label>
                <Select name="serial_verified" defaultValue={selected?.serial_verified ? "true" : "false"}><SelectTrigger /><SelectContent><SelectItem value="false">Non</SelectItem><SelectItem value="true">Oui</SelectItem></SelectContent></Select>
              </div>
              <div className="space-y-2"><Label>Filiale</Label>
                <Select name="subsidiary_id" defaultValue={selected?.subsidiary_id || undefined}><SelectTrigger><SelectValue placeholder="Non confirmée" /></SelectTrigger><SelectContent>{references.subsidiaries.map((item) => <SelectItem key={item.id} value={item.id}>{item.name}</SelectItem>)}</SelectContent></Select>
              </div>
              <div className="space-y-2"><Label>Emplacement</Label><Input name="location" defaultValue={selected?.location || ""} /></div>
              <div className="space-y-2 sm:col-span-2"><Label>Commentaire / motif</Label><Textarea name="comment" /></div>
            </DialogBody>
            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setEditOpen(false)}>Annuler</Button>
              <Button type="submit" disabled={pending}>Enregistrer</Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      <Dialog open={detailsOpen} onOpenChange={setDetailsOpen}>
        <DialogContent className="max-w-2xl">
          <DialogHeader>
            <DialogTitle>Fiche de l’équipement</DialogTitle>
            <DialogDescription>{selected?.equipment_number || selected?.id}</DialogDescription>
          </DialogHeader>
          {selected && (
            <DialogBody className="grid gap-4 sm:grid-cols-2">
              <Detail label="Identifiant" value={selected.id} mono />
              <Detail label="Numéro d’inventaire" value={selected.equipment_number || "Non renseigné"} />
              <Detail label="Numéro de série" value={selected.serial_number || "Non renseigné"} mono />
              <Detail label="Modèle" value={`${selected.model.brand} · ${selected.model.model}`} />
              <Detail label="Catégorie" value={selected.model.category?.name || "Non renseignée"} />
              <Detail label="Date d’acquisition" value={selected.acquisition_date ? new Date(selected.acquisition_date).toLocaleDateString("fr-FR") : "Non renseignée"} />
              <Detail label="État physique" value={selected.asset_condition ? CONDITION_LABELS[selected.asset_condition] : "Non évalué"} />
              <Detail label="Statut opérationnel" value={displayStatus(selected)} />
              <Detail label="Filiale" value={selected.subsidiary?.name || "Non confirmée"} />
              <Detail label="Emplacement" value={selected.location || "Non renseigné"} />
              <Detail label="Présence" value={selected.presence_confirmed === true ? "Confirmée" : "Non confirmée"} />
              <Detail label="Série vérifiée" value={selected.serial_verified ? "Oui" : "Non"} />
              <Detail label="Créé le" value={new Date(selected.created_at).toLocaleString("fr-FR")} />
              <Detail label="Modifié le" value={new Date(selected.updated_at).toLocaleString("fr-FR")} />
              {selected.activeAssignment?.collaborator && (
                <div className="sm:col-span-2 rounded-xl border border-blue-100 bg-blue-50 p-4">
                  <p className="text-xs font-medium uppercase tracking-wide text-blue-600">Affectation active</p>
                  <p className="mt-2 font-semibold text-slate-950">{selected.activeAssignment.collaborator.full_name}</p>
                  <p className="mt-1 text-sm text-slate-600">{selected.activeAssignment.collaborator.email}</p>
                </div>
              )}
            </DialogBody>
          )}
          <DialogFooter>
            <Button asChild variant="outline">
              <Link href={`/dashboard/stock/history?equipment=${selected?.id || ""}`}><History className="size-4" /> Voir l’historique</Link>
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  )
}

function Detail({ label, value, mono = false }: { label: string; value: string; mono?: boolean }) {
  return (
    <div className="rounded-lg border border-slate-200 bg-slate-50 p-3">
      <p className="text-xs font-medium text-slate-500">{label}</p>
      <p className={`mt-1 break-all text-sm text-slate-900 ${mono ? "font-mono" : ""}`}>{value}</p>
    </div>
  )
}

