"use client"

import * as React from "react"
import { useRouter } from "next/navigation"
import { toast } from "sonner"
import { Archive, Loader2 } from "lucide-react"

import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Checkbox } from "@/components/ui/checkbox"
import { Input } from "@/components/ui/input"
import {
  Dialog,
  DialogBody,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import { Label } from "@/components/ui/label"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import { Textarea } from "@/components/ui/textarea"
import {
  archiveUserWithStockReturns,
  getUserArchiveContext,
} from "@/app/dashboard/users/_actions"

type UserForArchive = {
  id: string
  full_name: string
  is_active: boolean
  archived_at?: string | null
  archive_reason?: string | null
}

type ArchiveAssignment = {
  id: string
  stock_model_id: string
  equipment_id: string | null
  serial_number: string | null
  imei_1: string | null
  imei_2: string | null
  ip_address: string | null
  condition: string | null
  assigned_date: string | null
  archive_return_status: string
  model: { name: string; brand: string; model: string } | null
  equipment: {
    equipment_number: string | null
    serial_number: string | null
    imei_1: string | null
    imei_2: string | null
    ip_address: string | null
    asset_condition: string | null
    operational_status: string
    presence_confirmed: boolean | null
  } | null
}

type ReturnStatus = "available" | "maintenance" | "out_of_service" | "retired"

type ReturnDraft = {
  physicallyReturned: boolean
  condition: string
  nextStatus: ReturnStatus
  location: string
  comment: string
}

const CONDITION_OPTIONS = [
  { value: "new", label: "Neuf" },
  { value: "excellent", label: "Excellent" },
  { value: "good", label: "Bon" },
  { value: "fair", label: "Correct" },
  { value: "poor", label: "Mauvais" },
  { value: "broken", label: "Cassé" },
]

function createReturnDraft(): ReturnDraft {
  return {
    physicallyReturned: false,
    condition: "",
    nextStatus: "available",
    location: "",
    comment: "",
  }
}

function assignmentTitle(assignment: ArchiveAssignment) {
  return [
    assignment.model?.brand,
    assignment.model?.model || assignment.model?.name,
  ].filter(Boolean).join(" ") || "Matériel sans modèle identifié"
}

export function UserArchiveDialog({
  user,
  open,
  onOpenChange,
  onArchived,
}: {
  user: UserForArchive | null
  open: boolean
  onOpenChange: (open: boolean) => void
  onArchived: (userId: string, archivedAt: string, archiveReason: string) => void
}) {
  const router = useRouter()
  const isAlreadyArchived = Boolean(user?.archived_at)
  const [assignments, setAssignments] = React.useState<ArchiveAssignment[]>([])
  const [drafts, setDrafts] = React.useState<Record<string, ReturnDraft>>({})
  const [reason, setReason] = React.useState("")
  const [isLoading, setIsLoading] = React.useState(false)
  const [isSaving, setIsSaving] = React.useState(false)
  const [loadError, setLoadError] = React.useState<string | null>(null)

  React.useEffect(() => {
    if (!open || !user) return

    let active = true
    setReason("")
    setIsLoading(true)
    setLoadError(null)
    getUserArchiveContext(user.id)
      .then((context) => {
        if (!active) return
        const activeAssignments = context.assignments as ArchiveAssignment[]
        setAssignments(activeAssignments)
        setDrafts(Object.fromEntries(
          activeAssignments.map((assignment) => [assignment.id, createReturnDraft()]),
        ))
      })
      .catch((error: unknown) => {
        if (!active) return
        console.error("Could not load user archive details:", error)
        setLoadError(error instanceof Error ? error.message : "Impossible de charger les restitutions.")
      })
      .finally(() => {
        if (active) setIsLoading(false)
      })

    return () => {
      active = false
    }
  }, [open, user])

  const updateDraft = (assignmentId: string, changes: Partial<ReturnDraft>) => {
    setDrafts((current) => ({
      ...current,
      [assignmentId]: { ...current[assignmentId], ...changes },
    }))
  }

  const handleSubmit = async () => {
    if (!user || isSaving) return
    if (!isAlreadyArchived && !reason.trim()) {
      toast.error("Veuillez indiquer le motif de l’archivage.")
      return
    }

    const selectedReturns = assignments
      .filter((assignment) => drafts[assignment.id]?.physicallyReturned)
    if (selectedReturns.some((assignment) =>
      !assignment.equipment_id ||
      !drafts[assignment.id].condition ||
      (drafts[assignment.id].condition === "broken" && drafts[assignment.id].nextStatus === "available")
    )) {
      toast.error("Chaque restitution confirmée doit avoir un état valide et un statut compatible.")
      return
    }

    setIsSaving(true)
    try {
      const result = await archiveUserWithStockReturns({
        userId: user.id,
        reason: isAlreadyArchived ? "" : reason,
        returns: selectedReturns.map((assignment) => ({
          assignmentId: assignment.id,
          physicallyReturned: true,
          condition: drafts[assignment.id].condition,
          nextStatus: drafts[assignment.id].nextStatus,
          location: drafts[assignment.id].location,
          comment: drafts[assignment.id].comment,
        })),
      })
      if (result?.error) throw new Error(result.error)
      if (!result?.success || !result.data) {
        throw new Error("L’archivage n’a pas retourné de résultat.")
      }

      const archivedAt = result.data.archived_at
      onArchived(user.id, archivedAt, isAlreadyArchived ? (user.archive_reason || "") : reason.trim())
      if (result.warning) toast.warning(result.warning)
      else if (result.data.pending_count > 0) {
        toast.warning(`Utilisateur archivé. ${result.data.pending_count} restitution(s) restent en attente; ces matériels demeurent affectés et indisponibles.`)
      } else {
        toast.success(
          result.data.archived_now
            ? "Utilisateur archivé et restitutions enregistrées."
            : "Restitutions enregistrées.",
        )
      }
      router.refresh()
      onOpenChange(false)
    } catch (error) {
      console.error("User archive operation failed:", error)
      toast.error(error instanceof Error ? error.message : "Impossible de terminer l’archivage.")
    } finally {
      setIsSaving(false)
    }
  }

  const selectedReturnCount = Object.values(drafts).filter((draft) => draft.physicallyReturned).length
  const canSubmit = !isLoading && !isSaving && !loadError &&
    (isAlreadyArchived || reason.trim().length > 0) &&
    assignments.every((assignment) => {
      const draft = drafts[assignment.id]
      return !draft?.physicallyReturned ||
        (Boolean(assignment.equipment_id) &&
          Boolean(draft.condition) &&
          !(draft.condition === "broken" && draft.nextStatus === "available"))
    })

  return (
    <Dialog open={open} onOpenChange={(nextOpen) => !isSaving && onOpenChange(nextOpen)}>
      <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-3xl">
        <DialogHeader>
          <DialogTitle>
            {isAlreadyArchived ? "Restitutions en attente" : "Archiver l’utilisateur"}
          </DialogTitle>
          <DialogDescription>
            {user?.full_name}. Les équipements non rendus restent affectés et ne redeviennent jamais disponibles automatiquement.
          </DialogDescription>
        </DialogHeader>

        <DialogBody className="space-y-5">
          {isAlreadyArchived && user?.archived_at && (
            <div className="rounded-md border bg-muted/30 p-3 text-sm">
              <p><span className="font-medium">Date d’archivage :</span> {new Date(user.archived_at).toLocaleString("fr-FR")}</p>
              {user.archive_reason && <p className="mt-1"><span className="font-medium">Motif :</span> {user.archive_reason}</p>}
            </div>
          )}

          {!isAlreadyArchived && (
            <div className="space-y-2">
              <Label htmlFor="user-archive-reason">Motif de l’archivage *</Label>
              <Textarea
                id="user-archive-reason"
                value={reason}
                onChange={(event) => setReason(event.target.value)}
                placeholder="Ex. : départ de l’entreprise"
                maxLength={1000}
                disabled={isSaving}
              />
            </div>
          )}

          <div className="flex items-center justify-between gap-3">
            <h3 className="font-medium">Matériels actuellement affectés</h3>
            <Badge variant="outline">{assignments.length}</Badge>
          </div>

          {isLoading && (
            <div className="flex items-center gap-2 py-6 text-sm text-muted-foreground">
              <Loader2 className="size-4 animate-spin" /> Chargement des affectations…
            </div>
          )}
          {loadError && <p role="alert" className="text-sm text-destructive">{loadError}</p>}
          {!isLoading && !loadError && assignments.length === 0 && (
            <p className="rounded-md border border-dashed p-4 text-sm text-muted-foreground">
              Aucun matériel n’est actuellement affecté à cet utilisateur.
            </p>
          )}

          {!isLoading && assignments.map((assignment) => {
            const draft = drafts[assignment.id] || createReturnDraft()
            const equipment = assignment.equipment
            const identifiers = [
              equipment?.equipment_number && `Inventaire : ${equipment.equipment_number}`,
              equipment?.serial_number || assignment.serial_number
                ? `Série : ${equipment?.serial_number || assignment.serial_number}`
                : null,
              equipment?.imei_1 || assignment.imei_1
                ? `IMEI : ${equipment?.imei_1 || assignment.imei_1}`
                : null,
              equipment?.imei_2 || assignment.imei_2
                ? `IMEI 2 : ${equipment?.imei_2 || assignment.imei_2}`
                : null,
            ].filter(Boolean)

            return (
              <section key={assignment.id} className="space-y-3 rounded-lg border p-4">
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div>
                    <h4 className="font-medium">{assignmentTitle(assignment)}</h4>
                    <p className="mt-1 text-xs text-muted-foreground">
                      {identifiers.length ? identifiers.join(" · ") : "Aucun identifiant enregistré"}
                    </p>
                  </div>
                  <Badge variant="outline" className={assignment.equipment_id
                    ? "border-orange-200 bg-orange-50 text-orange-800"
                    : "border-amber-200 bg-amber-50 text-amber-800"}>
                    {assignment.equipment_id
                      ? isAlreadyArchived ? "Restitution en attente" : "Affecté"
                      : "Matériel historique non rapproché"}
                  </Badge>
                </div>

                {!assignment.equipment_id ? (
                  <p className="text-sm text-amber-800">
                    Cette affectation historique n’est pas reliée à une fiche physique. Elle reste en attente et ne peut pas être remise en stock automatiquement.
                  </p>
                ) : (
                  <>
                    <div className="flex items-start gap-3">
                      <Checkbox
                        id={`returned-${assignment.id}`}
                        checked={draft.physicallyReturned}
                        onCheckedChange={(checked) => updateDraft(assignment.id, {
                          physicallyReturned: checked === true,
                        })}
                        disabled={isSaving}
                      />
                      <Label htmlFor={`returned-${assignment.id}`} className="cursor-pointer leading-5">
                        Restitution physique confirmée
                      </Label>
                    </div>

                    {draft.physicallyReturned && (
                      <div className="grid gap-3 sm:grid-cols-2">
                        <div className="space-y-2">
                          <Label htmlFor={`condition-${assignment.id}`}>État constaté *</Label>
                          <Select
                            value={draft.condition || "unassessed"}
                            onValueChange={(value) => updateDraft(assignment.id, {
                              condition: value === "unassessed" ? "" : value,
                              nextStatus: value === "broken" ? "out_of_service" : "available",
                            })}
                            disabled={isSaving}
                          >
                            <SelectTrigger id={`condition-${assignment.id}`}><SelectValue /></SelectTrigger>
                            <SelectContent>
                              <SelectItem value="unassessed">Choisir l’état</SelectItem>
                              {CONDITION_OPTIONS.map((condition) => (
                                <SelectItem key={condition.value} value={condition.value}>{condition.label}</SelectItem>
                              ))}
                            </SelectContent>
                          </Select>
                        </div>
                        <div className="space-y-2">
                          <Label htmlFor={`next-status-${assignment.id}`}>Statut après restitution *</Label>
                          <Select
                            value={draft.nextStatus}
                            onValueChange={(value) => updateDraft(assignment.id, { nextStatus: value as ReturnStatus })}
                            disabled={isSaving}
                          >
                            <SelectTrigger id={`next-status-${assignment.id}`}><SelectValue /></SelectTrigger>
                            <SelectContent>
                              {draft.condition !== "broken" && <SelectItem value="available">Disponible</SelectItem>}
                              <SelectItem value="maintenance">En maintenance</SelectItem>
                              <SelectItem value="out_of_service">Hors service</SelectItem>
                              <SelectItem value="retired">Retiré du parc</SelectItem>
                            </SelectContent>
                          </Select>
                        </div>
                        <div className="space-y-2">
                          <Label htmlFor={`location-${assignment.id}`}>Emplacement</Label>
                          <Input
                            id={`location-${assignment.id}`}
                            value={draft.location}
                            onChange={(event) => updateDraft(assignment.id, { location: event.target.value })}
                            disabled={isSaving}
                          />
                        </div>
                        <div className="space-y-2 sm:col-span-2">
                          <Label htmlFor={`comment-${assignment.id}`}>Commentaire de restitution</Label>
                          <Textarea
                            id={`comment-${assignment.id}`}
                            value={draft.comment}
                            onChange={(event) => updateDraft(assignment.id, { comment: event.target.value })}
                            disabled={isSaving}
                          />
                        </div>
                      </div>
                    )}
                  </>
                )}
              </section>
            )
          })}
        </DialogBody>

        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)} disabled={isSaving}>
            Annuler
          </Button>
          <Button onClick={handleSubmit} disabled={!canSubmit}>
            {isSaving ? <Loader2 className="mr-2 size-4 animate-spin" /> : <Archive className="mr-2 size-4" />}
            {isSaving
              ? "Enregistrement…"
              : isAlreadyArchived
                ? `Enregistrer les restitutions (${selectedReturnCount})`
                : "Archiver et enregistrer"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
