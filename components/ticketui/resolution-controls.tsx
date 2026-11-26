"use client"

import { useState } from "react"
import toast from "react-hot-toast"
import { CheckCircle } from "lucide-react"
import { Button } from "@/components/ui/button"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import { Label } from "@/components/ui/label"
import { Textarea } from "@/components/ui/textarea"
import { updateTicketStatus } from "@/app/dashboard/tickets/_actions"
import { canTransitionTicket } from "@/shared/ticket-status"
import { useRouter } from "next/navigation"

interface ResolutionControlsProps {
  ticketId: string
  status: string
  currentUserRole?: string
  isCreator?: boolean
  className?: string
}

export function ResolutionControls({
  ticketId,
  status,
  currentUserRole,
  isCreator = false,
  className,
}: ResolutionControlsProps) {
  const [isDialogOpen, setIsDialogOpen] = useState(false)
  const [feedback, setFeedback] = useState("")
  const [isSubmitting, setIsSubmitting] = useState(false)
  const router = useRouter()

  if (!canTransitionTicket(status, "resolved", currentUserRole, isCreator)) {
    return null
  }

  const handleResolve = async () => {
    if (isSubmitting) return
    setIsSubmitting(true)
    const loadingToast = toast.loading("Mise à jour du statut...")
    try {
      const result = await updateTicketStatus(ticketId, "resolved", feedback.trim())
      if (!result.success) {
        toast.error(result.error || "Échec de la résolution du ticket.", { id: loadingToast })
        return
      }

      toast.success("Ticket marqué comme traité.", { id: loadingToast })
      if (result.notificationError) {
        toast.error(`Notification email non envoyée : ${result.notificationError}`)
      }
      setIsDialogOpen(false)
      setFeedback("")
      router.refresh()
    } catch (error) {
      console.error("Error resolving ticket:", error)
      toast.error("Échec de la résolution du ticket. Veuillez réessayer.", { id: loadingToast })
    } finally {
      setIsSubmitting(false)
    }
  }

  return (
    <div className={className}>
      <Button
        type="button"
        variant="outline"
        onClick={() => setIsDialogOpen(true)}
        disabled={isSubmitting}
      >
        <CheckCircle className="mr-2 size-4" aria-hidden="true" />
        Marquer comme traité
      </Button>
      <Dialog open={isDialogOpen} onOpenChange={setIsDialogOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Marquer le ticket comme traité</DialogTitle>
            <DialogDescription>
              Le demandeur recevra une notification par email après la mise à jour.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-2">
            <Label htmlFor="resolution-feedback">Détails de résolution (facultatif)</Label>
            <Textarea
              id="resolution-feedback"
              value={feedback}
              onChange={(event) => setFeedback(event.target.value)}
              rows={4}
            />
          </div>
          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              onClick={() => setIsDialogOpen(false)}
              disabled={isSubmitting}
            >
              Annuler
            </Button>
            <Button type="button" onClick={handleResolve} disabled={isSubmitting}>
              {isSubmitting ? "Mise à jour..." : "Confirmer"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  )
}
