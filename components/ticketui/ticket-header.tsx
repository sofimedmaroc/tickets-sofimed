"use client"

import { useState, useEffect } from "react"
import toast from "react-hot-toast"
import { StatusBadge, PriorityBadge, DepartmentBadge } from "@/lib/ticket-badges"
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip"
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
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
  RotateCcw, Play, CheckCircle, XCircle, Clock, Pause,
  Crown, Loader, Trash2
} from "lucide-react"
import { ParticipantSelector } from "./participant-selector"
import { ResolutionControls } from "./resolution-controls"
import { 
  getTicketParticipantDetails, 
  removeTicketParticipant,
  deleteTicket,
  getCurrentUserId
} from "@/app/dashboard/tickets/_actions"
import {
  reopenTicket,
  markInProgress,
  resolveTicket,
  cancelTicket,
  setPending,
  closeTicket
} from "@/app/dashboard/tickets/_timeline-actions"
import { useRouter } from "next/navigation"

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
  status: "open" | "closed" | "pending" | "resolved" | "in_progress" | "cancelled"
  priority: "low" | "medium" | "high" | "urgent"
  department: "support" | "sales" | "hr" | "marketing" | "engineering" | "finance" | "security" | "general"
  activeTab: string
  onTabChange: (tab: string) => void
  createdBy?: string // Add creator ID to identify who created the ticket
  currentUserProfile?: any // Current user profile with role info
}

export function TicketHeader({
  ticketId,
  title,
  createdAt,
  status,
  priority,
  department,
  activeTab,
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

  const handleStatusChange = async (newStatus: string, actionName: string) => {
    if (isUpdatingStatus) return

    // Security check: Verify user has permission for this action
    let hasPermission = false
    switch (newStatus) {
      case 'in_progress':
        hasPermission = canStartOrResumeWork()
        break
      case 'pending':
        hasPermission = canSetPending()
        break
      case 'resolved':
      case 'cancelled':
      case 'open': // reopen
        hasPermission = canResolveCancelOrReopen()
        break
      case 'closed':
        hasPermission = canCloseTicket()
        break
      default:
        hasPermission = false
    }

    if (!hasPermission) {
      toast.error('Vous n\'avez pas les permissions pour effectuer cette action')
      return
    }

    // Show loading toast
    const loadingToast = toast.loading(`Mise à jour du statut du ticket vers ${actionName.toLowerCase()}...`)

    setIsUpdatingStatus(true)
    try {
      let result
      switch (newStatus) {
        case 'open':
          result = await reopenTicket(ticketId, `Ticket reopened via ${actionName}`)
          break
        case 'in_progress':
          result = await markInProgress(ticketId, `Ticket marked as in progress via ${actionName}`)
          break
        case 'resolved':
          result = await resolveTicket(ticketId, `Ticket resolved via ${actionName}`)
          break
        case 'cancelled':
          result = await cancelTicket(ticketId, `Ticket cancelled via ${actionName}`)
          break
        case 'pending':
          result = await setPending(ticketId, `Ticket marked as pending via ${actionName}`)
          break
        case 'closed':
          result = await closeTicket(ticketId, `Ticket closed via ${actionName}`)
          break
        default:
          toast.dismiss(loadingToast)
          return
      }

      if (result.success) {
        toast.success(`Ticket ${actionName.toLowerCase()} avec succès! ✅`, { id: loadingToast })
        router.refresh() // Refresh the page to show updated status
      } else {
        console.error('Failed to update status:', result.error)
        toast.error(result.error || 'Échec de la mise à jour du statut du ticket', { id: loadingToast })
      }
    } catch (error) {
      console.error('Error updating status:', error)
      toast.error('Échec de la mise à jour du statut du ticket. Veuillez réessayer.', { id: loadingToast })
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

  // Helper functions for role-based access control
  const isCurrentUserOwner = () => {
    return currentUserProfile?.id === createdBy
  }

  const isAdmin = () => {
    return currentUserProfile?.role === 'admin'
  }

  const isAgent = () => {
    return currentUserProfile?.role === 'agent'
  }

  const canStartOrResumeWork = () => {
    // Agents and admins can start or resume work
    return isAgent() || isAdmin()
  }

  const canResolveCancelOrReopen = () => {
    // Only admins or the ticket owner can resolve, cancel, or reopen
    return isAdmin() || isCurrentUserOwner()
  }

  const canCloseTicket = () => {
    // Only admins or the owner can close tickets
    return isAdmin() || isCurrentUserOwner()
  }

  const canSetPending = () => {
    // Only agents and admins can set tickets to pending
    return isAgent() || isAdmin()
  }

  const canDeleteTicket = () => {
    // Only admins can delete tickets
    return isAdmin()
  }

  // Debug logging for role-based access (remove in production)
  useEffect(() => {
    if (currentUserProfile) {
      console.log('🔐 Role-based access debug:', {
        currentUserRole: currentUserProfile.role,
        currentUserId: currentUserProfile.id,
        ticketCreatedBy: createdBy,
        isAdmin: isAdmin(),
        isAgent: isAgent(),
        isOwner: isCurrentUserOwner(),
        canStartWork: canStartOrResumeWork(),
        canResolve: canResolveCancelOrReopen(),
        canClose: canCloseTicket(),
        canSetPending: canSetPending(),
        canDelete: canDeleteTicket(),
        availableActions: getStatusActions().map(a => a.status)
      })
    }
  }, [currentUserProfile, createdBy, status])

  // Get available status actions based on current status and user permissions
  const getStatusActions = () => {
    const actions = []

    switch (status) {
      case 'open':
        // Start work - only agents and admins
        if (canStartOrResumeWork()) {
          actions.push(
            { status: 'in_progress', label: 'Commencer le Travail', icon: Play, color: 'text-yellow-600 hover:text-yellow-700' }
          )
        }
        // Resolve and cancel - only owner
        if (canResolveCancelOrReopen()) {
          actions.push(
            { status: 'resolved', label: 'Résoudre', icon: CheckCircle, color: 'text-green-600 hover:text-green-700' },
            { status: 'cancelled', label: 'Annuler', icon: XCircle, color: 'text-red-600 hover:text-red-700' }
          )
        }
        break
      case 'in_progress':
        // Set pending - only agents and admins
        if (canSetPending()) {
          actions.push(
            { status: 'pending', label: 'Marquer en Attente', icon: Clock, color: 'text-orange-600 hover:text-orange-700' }
          )
        }
        // Resolve and cancel - only owner
        if (canResolveCancelOrReopen()) {
          actions.push(
            { status: 'resolved', label: 'Résoudre', icon: CheckCircle, color: 'text-green-600 hover:text-green-700' },
            { status: 'cancelled', label: 'Annuler', icon: XCircle, color: 'text-red-600 hover:text-red-700' }
          )
        }
        break
      case 'pending':
        // Resume work - only agents and admins
        if (canStartOrResumeWork()) {
          actions.push(
            { status: 'in_progress', label: 'Reprendre', icon: Play, color: 'text-yellow-600 hover:text-yellow-700' }
          )
        }
        // Resolve and cancel - only owner
        if (canResolveCancelOrReopen()) {
          actions.push(
            { status: 'resolved', label: 'Résoudre', icon: CheckCircle, color: 'text-green-600 hover:text-green-700' },
            { status: 'cancelled', label: 'Annuler', icon: XCircle, color: 'text-red-600 hover:text-red-700' }
          )
        }
        break
      case 'resolved':
        // Reopen - only owner
        if (canResolveCancelOrReopen()) {
          actions.push(
            { status: 'open', label: 'Rouvrir', icon: RotateCcw, color: 'text-blue-600 hover:text-blue-700' }
          )
        }
        // Close - agents, admins, or owner
        if (canCloseTicket()) {
          actions.push(
            { status: 'closed', label: 'Fermer', icon: Pause, color: 'text-gray-600 hover:text-gray-700' }
          )
        }
        break
      case 'closed':
        // Reopen - only owner
        if (canResolveCancelOrReopen()) {
          actions.push(
            { status: 'open', label: 'Rouvrir', icon: RotateCcw, color: 'text-blue-600 hover:text-blue-700' }
          )
        }
        break
      case 'cancelled':
        // Reopen - only owner
        if (canResolveCancelOrReopen()) {
          actions.push(
            { status: 'open', label: 'Rouvrir', icon: RotateCcw, color: 'text-blue-600 hover:text-blue-700' }
          )
        }
        break
    }

    return actions
  }

  return (
    <div className="border-b p-4 bg-sidebar rounded-lg border border-gray-400/50">
      <div className="flex items-start gap-4">
        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-2 mb-2">
            <h1 className="text-lg font-semibold text-gray-900">{title}</h1>
            <span className="text-sm text-gray-400">•</span>
            <span className="text-sm text-gray-500">{createdAt}</span>
          </div>

          <div className="flex items-center justify-between mt-2">
            <div className="flex items-center gap-4">
              <div className="flex items-center gap-2">
                <StatusBadge status={status} />
                <PriorityBadge priority={priority} />
                <DepartmentBadge department={department} />
              </div>

              {/* View Tabs */}
              <Tabs value={activeTab} onValueChange={onTabChange} className="w-auto">
                <TabsList className="grid w-fit grid-cols-2 h-8">
                  <TabsTrigger value="conversation" className="h-6 px-2 text-xs cursor-pointer">
                    <MessageSquare className="h-3 w-3" /> Messages
                  </TabsTrigger>
                  <TabsTrigger value="timeline" className="h-6 px-2 text-xs cursor-pointer">
                    <GitBranch className="h-3 w-3" /> Chronologie
                  </TabsTrigger>
                </TabsList>
              </Tabs>
            </div>

            <div className="flex items-center gap-4">
              {/* Status Management Buttons */}
              <div className="flex items-center gap-1">
                {getStatusActions().length > 0 ? (
                  getStatusActions().map((action) => {
                    const Icon = action.icon
                    return (
                      <Tooltip key={action.status}>
                        <TooltipTrigger asChild>
                          <Button
                            variant="ghost"
                            size="sm"
                            className={`h-8 px-2 ${action.color} transition-colors cursor-pointer ${isUpdatingStatus ? 'opacity-50 cursor-not-allowed' : ''
                              } flex items-center gap-1`}
                            onClick={() => handleStatusChange(action.status, action.label)}
                            disabled={isUpdatingStatus}
                            title={action.label}
                          >
                            {isUpdatingStatus ? (
                              <Loader className="h-4 w-4 animate-spin" />
                            ) : (
                              <Icon className="h-4 w-4" />
                            )}
                            <span className="ml-1 text-xs hidden sm:inline">{action.label}</span>
                          </Button>
                        </TooltipTrigger>
                        <TooltipContent>
                          <p>{action.label}</p>
                        </TooltipContent>
                      </Tooltip>
                    )
                  })
                ) : (
                  <Tooltip>
                    <TooltipTrigger asChild>
                      <div className="h-8 px-2 flex items-center gap-1 text-gray-400 text-xs">
                        <Clock className="h-4 w-4" />
                        <span className="hidden sm:inline">Aucune action disponible</span>
                      </div>
                    </TooltipTrigger>
                    <TooltipContent>
                      <p>Vous n'avez pas les permissions pour modifier le statut de ce ticket</p>
                    </TooltipContent>
                  </Tooltip>
                )}
              </div>

              {/* Delete Button - Only for Admin Users */}
              {canDeleteTicket() && (
                <Dialog open={showDeleteDialog} onOpenChange={setShowDeleteDialog}>
                  <DialogTrigger asChild>
                    <Button
                      variant="ghost"
                      size="sm"
                      className="h-8 px-2 text-red-600 hover:text-red-700 hover:bg-red-50 transition-colors cursor-pointer flex items-center gap-1"
                      disabled={isDeleting || isUpdatingStatus}
                      title="Supprimer le ticket"
                    >
                      {isDeleting ? (
                        <Loader className="h-4 w-4 animate-spin" />
                      ) : (
                        <Trash2 className="h-4 w-4" />
                      )}
                      <span className="ml-1 text-xs hidden sm:inline">Supprimer</span>
                    </Button>
                  </DialogTrigger>
                <DialogContent showCloseButton={false} className="max-w-md">
                  <DialogHeader>
                    <DialogTitle className="text-red-600 flex items-center gap-2">
                      <Trash2 className="h-5 w-5" />
                      Supprimer le ticket
                    </DialogTitle>
                    <DialogDescription className="space-y-3 pt-2">
                      <p className="text-gray-700">Cette action est <span className="font-semibold text-red-600">irréversible</span>. Le ticket et tous ses messages seront définitivement supprimés.</p>
                      <div className="bg-gray-50 p-3 rounded-md border">
                        <p className="text-sm text-gray-600 space-y-1">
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
                      className="bg-white"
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

              {/* Resolution Controls */}
              {/* <ResolutionControls ticketId={ticketId} status={status} /> */}

              {/* Ticket Participants */}
              <div className="flex items-center gap-2">
                <span className="text-sm text-gray-600 font-medium">Participants :</span>

                {isLoading ? (
                  <div className="flex gap-1">
                    {[1, 2, 3].map((i) => (
                      <div key={i} className="w-6 h-6 bg-gray-200 rounded-full animate-pulse" />
                    ))}
                  </div>
                ) : (
                  <>
                    <Tooltip>
                      <TooltipTrigger asChild>
                        <div className="*:data-[slot=avatar]:ring-background flex -space-x-2 *:data-[slot=avatar]:ring-2 cursor-pointer">
                          {displayParticipants.map((participant, index) => (
                            <Avatar key={`${participant.participant_type}-${participant.participant_value}`} className="w-6 h-6">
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
                            <Avatar className="w-6 h-6">
                              <AvatarFallback className="bg-gray-500 text-white font-semibold text-xs">
                                +{remainingCount}
                              </AvatarFallback>
                            </Avatar>
                          )}
                        </div>
                      </TooltipTrigger>
                      <TooltipContent side="bottom" align="end" className="max-w-sm bg-gray-900 border-gray-700 text-white p-4 mt-2">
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
                                    className="h-6 w-6 p-0 opacity-0 group-hover/participant:opacity-100 transition-opacity text-gray-400 hover:text-red-400 hover:bg-red-500/10"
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
                      className="h-6 w-6 p-0 text-gray-500 hover:text-blue-600 hover:bg-blue-50 cursor-pointer"
                      onClick={() => setIsParticipantSelectorOpen(true)}
                      title="Add participant"
                    >
                      <Plus className="h-4 w-4" />
                    </Button>
                  </>
                )}
              </div>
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