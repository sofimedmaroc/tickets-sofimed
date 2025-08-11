"use client"

import { useState } from "react"
import { Button } from "@/components/ui/button"
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip"
import { 
  Dialog, 
  DialogContent, 
  DialogHeader, 
  DialogTitle, 
  DialogTrigger,
  DialogFooter,
  DialogDescription,
  DialogBody
} from "@/components/ui/dialog"
import { Textarea } from "@/components/ui/textarea"
import { Label } from "@/components/ui/label"
import { CheckCircle, XCircle, MoreHorizontal } from "lucide-react"
import { updateTicketStatus, resolveTicket } from "@/app/dashboard/tickets/_actions"
import { useRouter } from "next/navigation"

interface ResolutionControlsProps {
  ticketId: string
  status: "open" | "closed" | "pending" | "resolved" | "in_progress" | "cancelled"
  className?: string
}

export function ResolutionControls({ ticketId, status, className }: ResolutionControlsProps) {
  const [isResolveDialogOpen, setIsResolveDialogOpen] = useState(false)
  const [isCancelDialogOpen, setIsCancelDialogOpen] = useState(false)
  const [feedback, setFeedback] = useState("")
  const [isSubmitting, setIsSubmitting] = useState(false)
  const router = useRouter()

  // Don't show controls if ticket is already resolved, closed, or cancelled
  if (status === 'resolved' || status === 'closed' || status === 'cancelled') {
    return null
  }

  const handleResolve = async () => {
    setIsSubmitting(true)
    try {
      const result = await resolveTicket(ticketId, feedback.trim() || undefined)
      if (result.success) {
        setIsResolveDialogOpen(false)
        setFeedback("")
        router.refresh()
      } else {
        console.error("Failed to resolve ticket:", result.error)
      }
    } catch (error) {
      console.error("Error resolving ticket:", error)
    } finally {
      setIsSubmitting(false)
    }
  }

  const handleCancel = async () => {
    setIsSubmitting(true)
    try {
      const result = await updateTicketStatus(ticketId, 'cancelled')
      if (result.success) {
        setIsCancelDialogOpen(false)
        router.refresh()
      } else {
        console.error("Failed to cancel ticket:", result.error)
      }
    } catch (error) {
      console.error("Error cancelling ticket:", error)
    } finally {
      setIsSubmitting(false)
    }
  }

  const resetResolveDialog = () => {
    setIsResolveDialogOpen(false)
    setFeedback("")
  }

  const resetCancelDialog = () => {
    setIsCancelDialogOpen(false)
  }

  return (
    <div className={`flex items-center gap-1 ${className}`}>
      {/* Resolve Ticket */}
      <Dialog open={isResolveDialogOpen} onOpenChange={setIsResolveDialogOpen}>
        <Tooltip>
          <TooltipTrigger asChild>
            <DialogTrigger asChild>
              <Button
                variant="ghost"
                size="sm"
                className="h-7 w-7 p-0 text-green-600 hover:text-green-700 hover:bg-green-50 border border-green-200 hover:border-green-300 transition-all"
              >
                <CheckCircle className="h-4 w-4" />
              </Button>
            </DialogTrigger>
          </TooltipTrigger>
          <TooltipContent side="top" className="bg-gray-900 border-gray-700 text-white text-sm">
            <div className="font-medium">Résoudre le Ticket</div>
            <div className="text-xs text-gray-300 mt-1">Marquer le ticket comme résolu</div>
          </TooltipContent>
        </Tooltip>

        <DialogContent className="sm:max-w-[600px]">
          <DialogHeader>
            <DialogTitle>Résoudre le Ticket</DialogTitle>
            <DialogDescription>
              Marquer ce ticket comme résolu. Vous pouvez optionnellement fournir un retour sur la résolution.
            </DialogDescription>
          </DialogHeader>
          
          <DialogBody>
            <div className="space-y-2">
              <Label htmlFor="feedback">Retour (Optionnel)</Label>
              <Textarea
                id="feedback"
                placeholder="Décrivez comment ce problème a été résolu ou tout retour pour l'utilisateur..."
                value={feedback}
                onChange={(e) => setFeedback(e.target.value)}
                className="min-h-[120px] border-gray-400 rounded-sm"
                rows={5}
              />
            </div>
          </DialogBody>

          <DialogFooter>
            <Button 
              type="button" 
              variant="outline" 
              onClick={resetResolveDialog} 
              disabled={isSubmitting}
              className="rounded-sm"
            >
              Annuler
            </Button>
            <Button 
              type="button"
              onClick={handleResolve}
              disabled={isSubmitting}
              className="bg-green-600 hover:bg-green-700 text-white cursor-pointer w-36 rounded-sm"
            >
              {isSubmitting ? "Résolution..." : "Résoudre le Ticket"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Cancel Ticket */}
      <Dialog open={isCancelDialogOpen} onOpenChange={setIsCancelDialogOpen}>
        <Tooltip>
          <TooltipTrigger asChild>
            <DialogTrigger asChild>
              <Button
                variant="ghost"
                size="sm"
                className="h-7 w-7 p-0 text-red-600 hover:text-red-700 hover:bg-red-50 border border-red-200 hover:border-red-300 transition-all"
              >
                <XCircle className="h-4 w-4" />
              </Button>
            </DialogTrigger>
          </TooltipTrigger>
          <TooltipContent side="top" className="bg-gray-900 border-gray-700 text-white text-sm">
            <div className="font-medium">Annuler le Ticket</div>
            <div className="text-xs text-gray-300 mt-1">Marquer le ticket comme annulé</div>
          </TooltipContent>
        </Tooltip>

        <DialogContent className="sm:max-w-[500px]">
          <DialogHeader>
            <DialogTitle>Annuler le Ticket</DialogTitle>
            <DialogDescription>
              Êtes-vous sûr de vouloir annuler ce ticket ? Cette action ne peut pas être annulée.
            </DialogDescription>
          </DialogHeader>

          <DialogFooter>
            <Button 
              type="button" 
              variant="outline" 
              onClick={resetCancelDialog} 
              disabled={isSubmitting}
              className="rounded-sm"
            >
              Garder le Ticket
            </Button>
            <Button 
              type="button"
              onClick={handleCancel}
              disabled={isSubmitting}
              className="bg-red-600 hover:bg-red-700 text-white cursor-pointer w-36 rounded-sm"
            >
              {isSubmitting ? "Annulation..." : "Annuler le Ticket"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* More Actions */}
      <Tooltip>
        <TooltipTrigger asChild>
          <Button
            variant="ghost"
            size="sm"
            className="h-7 w-7 p-0 text-gray-500 hover:text-gray-700 hover:bg-gray-100 border border-gray-200 hover:border-gray-300 transition-all"
          >
            <MoreHorizontal className="h-4 w-4" />
          </Button>
        </TooltipTrigger>
        <TooltipContent side="top" className="bg-gray-900 border-gray-700 text-white text-sm">
          <div className="font-medium">More Actions</div>
          <div className="text-xs text-gray-300 mt-1">Additional ticket options</div>
        </TooltipContent>
      </Tooltip>
    </div>
  )
}