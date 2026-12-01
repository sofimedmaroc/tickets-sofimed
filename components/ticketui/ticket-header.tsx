"use client"

import { useState, useEffect } from "react"
import toast from "react-hot-toast"
import { StatusBadge, PriorityBadge, DepartmentBadge } from "@/lib/ticket-badges"
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip"
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar"
import { Button } from "@/components/ui/button"
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog"
import {
  X, Plus, Users, Building, Globe, MessageSquare, GitBranch,
  ArrowRight, CalendarDays, Crown, Loader, Trash2
} from "lucide-react"
import { ParticipantSelector } from "./participant-selector"
import { 
  getTicketParticipantDetails, 
  removeTicketParticipant,
  deleteTicket,
  transitionWorkTicketStatus,
} from "@/app/dashboard/tickets/_actions"
import {
  getNextWorkTicketStatus,
  isWorkTicketStatus,
  TICKET_STATUS_LABELS,
  type WorkTicketStatus,
} from "@/shared/ticket-status"
import { useRouter } from "next/navigation"
import type { Profile } from "@/types/database"

interface ParticipantDetail {
  participant_type: 'user' | 'department' | 'subsidiary'
  participant_value: string
  user_id?: string
  user_name?: string
  user_email?: string
  user_avatar?: string
  user_role?: string
  department_name?: string
  subsidiary_name?: string
}

interface TicketHeaderProps {
  ticketId: string
  title: string
  createdAt: string
  status: "open" | "closed" | "pending" | "resolved" | "in_progress" | "processing" | "cancelled"
  priority: "low" | "medium" | "high" | "urgent"
  department: "support" | "sales" | "hr" | "marketing" | "engineering" | "finance" | "security" | "general"
  resolutionConfirmed?: boolean
  activeTab?: string
  onTabChange?: (tab: string) => void
  createdBy?: string // Add creator ID to identify who created the ticket
  currentUserProfile?: Pick<Profile, "id" | "role"> | null
}

export function TicketHeader({
  ticketId,
  title,
  createdAt,
  status,
  priority,
  department,
  resolutionConfirmed = false,
  activeTab = "conversation",
  onTabChange,
  createdBy,
  currentUserProfile
}: TicketHeaderProps) {
  const [participants, setParticipants] = useState<ParticipantDetail[]>([])
  const [isParticipantSelectorOpen, setIsParticipantSelectorOpen] = useState(false)
  const [isLoading, setIsLoading] = useState(true)
  const [isUpdatingStatus, setIsUpdatingStatus] = useState(false)
  const [removingParticipant, setRemovingParticipant] = useState<string | null>(null)
  const [isDeleting, setIsDeleting] = useState(false)
  const [showDeleteDialog, setShowDeleteDialog] = useState(false)
  const router = useRouter()

  const loadParticipants = async () => {
    setIsLoading(true)
    try {
      const details = await getTicketParticipantDetails(ticketId)
      setParticipants(details)
    } catch (error) {
      console.error('Error loading participants:', error)
    } finally {
      setIsLoading(false)
    }
  }

  useEffect(() => {
    loadParticipants()
  }, [ticketId])

  const handleRemoveParticipant = async (type: 'user' | 'department' | 'subsidiary', value: string) => {
    const participantKey = `${type}:${value}`
    if (removingParticipant === participantKey) return

    setRemovingParticipant(participantKey)
    const loadingToast = toast.loading('Removing participant...')

    try {
      const result = await removeTicketParticipant(ticketId, type, value)
      if (result.success) {
        toast.success('Participant supprimé avec succès! 👥', { id: loadingToast })
        loadParticipants() // Reload participants
      } else {
        toast.error(result.error || 'Échec de la suppression du participant', { id: loadingToast })
      }
    } catch (error) {
      console.error('Error removing participant:', error)
      toast.error('Échec de la suppression du participant. Veuillez réessayer.', { id: loadingToast })
    } finally {
      setRemovingParticipant(null)
    }
  }

  const handleStatusChange = async (currentStatus: WorkTicketStatus) => {
    if (isUpdatingStatus) return

    if (!isAdmin()) {
      toast.error("Seul un administrateur peut modifier le statut.")
      return
    }

    const loadingToast = toast.loading("Mise à jour du statut du ticket...")
    setIsUpdatingStatus(true)
    try {
      const result = await transitionWorkTicketStatus(ticketId, currentStatus)

      if (result.success) {
        toast.success(`Statut mis à jour : ${TICKET_STATUS_LABELS[result.status]}.`, { id: loadingToast })
        if (result.notificationError) {
          toast.error(`Notification email non envoyée : ${result.notificationError}`)
        }
        router.refresh()
      } else {
        toast.error(result.error || "Échec de la mise à jour du statut.", { id: loadingToast })
      }
    } catch (error) {
      console.error('Error updating status:', error)
      toast.error("Échec de la mise à jour du statut. Veuillez réessayer.", { id: loadingToast })
    } finally {
      setIsUpdatingStatus(false)
    }
  }

  const handleDeleteTicket = async () => {
    if (isDeleting) return

    const loadingToast = toast.loading('Suppression du ticket en cours...')

    setIsDeleting(true)
    try {
      const result = await deleteTicket(ticketId)

      if (result.success) {
        toast.success('Ticket supprimé avec succès! 🗑️', { id: loadingToast })
        // Navigate back to tickets list
        router.push('/dashboard/tickets')
      } else {
        console.error('Failed to delete ticket:', result.error)
        toast.error(result.error || 'Échec de la suppression du ticket', { id: loadingToast })
      }
    } catch (error) {
      console.error('Error deleting ticket:', error)
      toast.error('Échec de la suppression du ticket. Veuillez réessayer.', { id: loadingToast })
    } finally {
      setIsDeleting(false)
      setShowDeleteDialog(false)
    }
  }

  const getParticipantIcon = (type: 'user' | 'department' | 'subsidiary') => {
    switch (type) {
      case 'user': return <Users className="h-3 w-3" />
      case 'department': return <Building className="h-3 w-3" />
      case 'subsidiary': return <Globe className="h-3 w-3" />
    }
  }

  const getParticipantColor = (type: 'user' | 'department' | 'subsidiary', index: number) => {
    const colors = {
      user: ['bg-blue-500', 'bg-green-500', 'bg-purple-500', 'bg-pink-500', 'bg-indigo-500', 'bg-cyan-500'],
      department: ['bg-orange-500', 'bg-amber-500', 'bg-yellow-500'],
      subsidiary: ['bg-teal-500', 'bg-emerald-500', 'bg-lime-500']
    }
    return colors[type][index % colors[type].length]
  }

  // Check if a participant is the ticket creator
  const isCreator = (participant: ParticipantDetail) => {
    return participant.participant_type === 'user' &&
      participant.participant_value === createdBy
  }

  const displayParticipants = participants.slice(0, 4)
  const remainingCount = participants.length - 4

  const isAdmin = () => {
    return currentUserProfile?.role === 'admin'
  }

  const canDeleteTicket = () => {
    // Only admins can delete tickets
    return isAdmin()
  }

  const currentWorkStatus = isWorkTicketStatus(status) ? status : null
  const nextWorkStatus = currentWorkStatus
    ? getNextWorkTicketStatus(currentWorkStatus)
    : null

  return (
    <div className="rounded-xl border border-border bg-card p-4 text-card-foreground shadow-sm sm:px-5">
      <div className="min-w-0 space-y-4">
          <div className="flex min-w-0 flex-wrap items-baseline gap-x-3 gap-y-1">
            <h1 className="min-w-0 break-words text-xl font-semibold tracking-tight sm:text-2xl">{title}</h1>
            <span className="inline-flex items-center gap-1.5 text-xs text-muted-foreground">
              <CalendarDays className="h-3.5 w-3.5" aria-hidden="true" />
              {createdAt}
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-x-5 gap-y-3">
            <div className="flex min-w-0 flex-1 flex-col gap-3 sm:flex-row sm:flex-wrap sm:items-center sm:gap-x-6">
              <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
                <StatusBadge
                  status={status}
                  resolutionConfirmed={resolutionConfirmed}
                  className="h-7 rounded-md px-2.5"
                />
                {currentWorkStatus && nextWorkStatus && (
                  <>
                    <ArrowRight className="h-4 w-4 text-muted-foreground" aria-hidden="true" />
                    {isAdmin() ? (
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        className="h-7 rounded-md px-2 text-xs"
                        onClick={() => handleStatusChange(currentWorkStatus)}
                        disabled={isUpdatingStatus}
                        aria-label={`Passer le statut à ${TICKET_STATUS_LABELS[nextWorkStatus]}`}
                      >
                        {isUpdatingStatus ? (
                          <Loader className="mr-1 h-3 w-3 animate-spin" />
                        ) : null}
                        {TICKET_STATUS_LABELS[nextWorkStatus]}
                      </Button>
                    ) : (
                      <span className="text-xs text-muted-foreground">
                        {TICKET_STATUS_LABELS[nextWorkStatus]}
                      </span>
                    )}
                  </>
                )}
              </div>
              <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
                <PriorityBadge priority={priority} className="h-7 rounded-md px-2.5" />
                <DepartmentBadge department={department} className="h-7 rounded-md px-2.5" />
              </div>
              {onTabChange && (
                <Tabs value={activeTab} onValueChange={onTabChange} className="w-auto sm:ml-auto">
                  <TabsList aria-label="Vues du ticket" className="h-9 w-fit rounded-lg border border-border bg-muted/60 p-1">
                    <TabsTrigger value="conversation" className="h-7 cursor-pointer px-3 text-xs text-muted-foreground transition-colors hover:text-foreground data-[state=active]:bg-background data-[state=active]:text-foreground data-[state=active]:shadow-sm">
                      <MessageSquare className="size-3.5" /> Messages
                    </TabsTrigger>
                    <TabsTrigger value="timeline" className="h-7 cursor-pointer px-3 text-xs text-muted-foreground transition-colors hover:text-foreground data-[state=active]:bg-background data-[state=active]:text-foreground data-[state=active]:shadow-sm">
                      <GitBranch className="size-3.5" /> Chronologie
                    </TabsTrigger>
                  </TabsList>
                </Tabs>
              )}
            </div>

            <div className="flex flex-wrap items-center gap-x-4 gap-y-3 sm:ml-auto">
              {/* Delete Button - Only for Admin Users */}
              {canDeleteTicket() && (
                <Dialog open={showDeleteDialog} onOpenChange={setShowDeleteDialog}>
                  <DialogTrigger asChild>
                    <Button
                      variant="ghost"
                      size="sm"
                      className="h-9 cursor-pointer gap-1.5 rounded-lg px-2.5 text-xs text-red-600 transition-colors hover:bg-red-50 hover:text-red-700 dark:text-red-400 dark:hover:bg-red-950/50 dark:hover:text-red-300"
                      disabled={isDeleting || isUpdatingStatus}
                      title="Supprimer le ticket"
                    >
                      {isDeleting ? (
                        <Loader className="h-4 w-4 animate-spin" />
                      ) : (
                        <Trash2 className="h-4 w-4" />
                      )}
                      <span>Supprimer</span>
                    </Button>
                  </DialogTrigger>
                <DialogContent showCloseButton={false} className="max-w-md">
                  <DialogHeader>
                    <DialogTitle className="text-red-600 flex items-center gap-2">
                      <Trash2 className="h-5 w-5" />
                      Supprimer le ticket
                    </DialogTitle>
                    <DialogDescription className="space-y-3 pt-2">
                      <p className="text-foreground">Cette action est <span className="font-semibold text-red-600 dark:text-red-400">irréversible</span>. Le ticket et tous ses messages seront définitivement supprimés.</p>
                      <div className="rounded-md border bg-muted/50 p-3">
                        <p className="space-y-1 text-sm text-muted-foreground">
                          <span className="block"><strong>Ticket :</strong> <span className="font-mono text-red-600">{title}</span></span>
                          <span className="block"><strong>Créé le :</strong> {createdAt}</span>
                          <span className="block"><strong>Statut :</strong> <span className="font-semibold">{status}</span></span>
                        </p>
                      </div>
                    </DialogDescription>
                  </DialogHeader>
                  <DialogFooter className="gap-2">
                    <Button
                      variant="outline"
                      onClick={() => setShowDeleteDialog(false)}
                      disabled={isDeleting}
                    >
                      Annuler
                    </Button>
                    <Button
                      onClick={handleDeleteTicket}
                      disabled={isDeleting}
                      className="bg-red-600 hover:bg-red-700 text-white"
                    >
                      {isDeleting ? (
                        <>
                          <Loader className="h-4 w-4 animate-spin mr-2" />
                          Suppression...
                        </>
                      ) : (
                        <>
                          <Trash2 className="h-4 w-4 mr-2" />
                          Supprimer définitivement
                        </>
                      )}
                    </Button>
                  </DialogFooter>
                </DialogContent>
              </Dialog>
              )}

              {/* Ticket Participants */}
              <div className="flex items-center gap-2">
                <span className="text-xs font-medium text-muted-foreground">Participants</span>

                {isLoading ? (
                  <div className="flex gap-1">
                    {[1, 2, 3].map((i) => (
                      <div key={i} className="h-8 w-8 animate-pulse rounded-full bg-muted" />
                    ))}
                  </div>
                ) : (
                  <>
                    <Tooltip>
                      <TooltipTrigger asChild>
                        <div tabIndex={0} aria-label={`Voir les ${participants.length} participants`} className="flex cursor-pointer -space-x-2 rounded-full outline-none focus-visible:ring-2 focus-visible:ring-ring *:data-[slot=avatar]:ring-2 *:data-[slot=avatar]:ring-card">
                          {participants.length === 0 && (
                            <span className="flex h-8 w-8 items-center justify-center rounded-full bg-muted text-muted-foreground">
                              <Users className="h-4 w-4" aria-hidden="true" />
                            </span>
                          )}
                          {displayParticipants.map((participant, index) => (
                            <Avatar key={`${participant.participant_type}-${participant.participant_value}`} className="h-8 w-8">
                              {participant.participant_type === 'user' && participant.user_avatar ? (
                                <AvatarImage src={participant.user_avatar} />
                              ) : null}
                              <AvatarFallback className={`${getParticipantColor(participant.participant_type, index)} text-white font-semibold text-xs flex items-center justify-center`}>
                                {participant.participant_type === 'user'
                                  ? participant.user_name?.split(' ').map(n => n[0]).join('').toUpperCase() || 'U'
                                  : participant.participant_type === 'department'
                                    ? <Building className="h-3 w-3" />
                                    : <Globe className="h-3 w-3" />}
                              </AvatarFallback>
                            </Avatar>
                          ))}
                          {remainingCount > 0 && (
                            <Avatar className="h-8 w-8">
                              <AvatarFallback className="bg-muted text-xs font-semibold text-muted-foreground">
                                +{remainingCount}
                              </AvatarFallback>
                            </Avatar>
                          )}
                        </div>
                      </TooltipTrigger>
                      <TooltipContent side="bottom" align="end" className="mt-2 max-h-[60vh] max-w-[calc(100vw-2rem)] overflow-y-auto border-gray-700 bg-gray-900 p-4 text-white sm:max-w-sm">
                        <div className="space-y-3">
                          <div className="pb-2 border-b border-gray-700">
                            <div className="font-semibold text-white">Ticket Participants</div>
                            <div className="text-xs text-gray-400">{participants.length} participants can interact with this ticket</div>
                          </div>

                          <div className="space-y-2">
                            {participants.map((participant, index) => (
                              <div key={`${participant.participant_type}-${participant.participant_value}`} className="flex items-center gap-2 text-sm group/participant">
                                <Avatar className="w-6 h-6">
                                  {participant.participant_type === 'user' && participant.user_avatar ? (
                                    <AvatarImage src={participant.user_avatar} />
                                  ) : null}
                                  <AvatarFallback className={`${getParticipantColor(participant.participant_type, index)} text-white font-semibold text-xs flex items-center justify-center`}>
                                    {participant.participant_type === 'user'
                                      ? participant.user_name?.split(' ').map(n => n[0]).join('').toUpperCase() || 'U'
                                      : participant.participant_type === 'department'
                                        ? <Building className="h-3 w-3" />
                                        : <Globe className="h-3 w-3" />}
                                  </AvatarFallback>
                                </Avatar>
                                <div className="flex-1">
                                  <div className="flex items-center gap-2">
                                    {/* {getParticipantIcon(participant.participant_type)} */}
                                    <span className="text-gray-300 font-medium">
                                      {participant.participant_type === 'user'
                                        ? participant.user_name || 'Unknown User'
                                        : participant.participant_type === 'department'
                                          ? participant.department_name || participant.participant_value
                                          : participant.subsidiary_name || participant.participant_value}
                                    </span>
                                  </div>
                                  <div className="flex items-center gap-2 mt-1">
                                    {/* <Badge variant="outline" className="text-xs text-gray-400 border-gray-600">
                                    {participant.participant_type === 'user' ? 'Individual User' : 
                                     participant.participant_type === 'department' ? 'Department Access' : 'Subsidiary Access'}
                                  </Badge> */}
                                    {/* {participant.participant_type === 'user' && participant.user_role && (
                                    <Badge variant="outline" className="text-xs text-gray-400 border-gray-600">
                                      {participant.user_role}
                                    </Badge>
                                  )} */}
                                    {participant.participant_type === 'user' && participant.user_email && (
                                      <span className="text-xs text-gray-500">
                                        {participant.user_email}
                                      </span>
                                    )}
                                  </div>
                                </div>
                                {!isCreator(participant) && (
                                  <Button
                                    variant="ghost"
                                    size="sm"
                                    className="h-6 w-6 p-0 text-gray-400 transition-colors hover:bg-red-500/10 hover:text-red-400"
                                    onClick={() => handleRemoveParticipant(participant.participant_type, participant.participant_value)}
                                    disabled={removingParticipant === `${participant.participant_type}:${participant.participant_value}`}
                                    title={`Remove ${participant.participant_type === 'user' ? 'user' : participant.participant_type} participant`}
                                  >
                                    {removingParticipant === `${participant.participant_type}:${participant.participant_value}` ? (
                                      <Loader className="h-3 w-3 animate-spin" />
                                    ) : (
                                      <X className="h-3 w-3" />
                                    )}
                                  </Button>
                                )}
                                {isCreator(participant) && (
                                  <div className="h-6 w-6 flex items-center justify-center">
                                    {/* <Badge variant="secondary" className="text-xs px-1 py-0 h-4 bg-blue-100 text-blue-700 border-blue-200">
                                    Creator
                                  </Badge> */}
                                    <Crown className="h-3 w-3 text-yellow-500" />
                                  </div>
                                )}
                              </div>
                            ))}
                          </div>
                        </div>
                      </TooltipContent>
                    </Tooltip>

                    <Button
                      variant="ghost"
                      size="sm"
                      className="h-8 w-8 cursor-pointer rounded-full border border-dashed border-border p-0 text-muted-foreground transition-colors hover:border-primary hover:bg-primary/10 hover:text-primary"
                      onClick={() => setIsParticipantSelectorOpen(true)}
                      title="Ajouter un participant"
                      aria-label="Ajouter un participant"
                    >
                      <Plus className="h-4 w-4" />
                    </Button>
                  </>
                )}
            </div>
          </div>
        </div>
      </div>

      <ParticipantSelector
        ticketId={ticketId}
        isOpen={isParticipantSelectorOpen}
        onClose={() => setIsParticipantSelectorOpen(false)}
        onParticipantAdded={loadParticipants}
      />
    </div>
  )
}