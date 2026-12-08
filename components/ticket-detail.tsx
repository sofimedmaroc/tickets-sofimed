"use client"

import { useState, useEffect, useRef } from "react"
import toast from "react-hot-toast"
import { TooltipProvider } from "@/components/ui/tooltip"
import { TicketHeader, MessageList, TicketEditor } from "@/components/ticketui"
import { TicketTimeline } from "@/components/ticketui/ticket-timeline"
import { getTicketTimeline, type TimelineEvent } from "@/app/dashboard/tickets/_timeline-actions"
import { Loader } from "lucide-react"
import type { Message as TicketMessage } from "@/components/ticketui/types"
import { Button } from "@/components/ui/button"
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
  confirmTicketResolution,
  getTicketStatus,
  sendTicketMessage,
} from "@/app/dashboard/tickets/_actions"
import { isTicketConversationClosed } from "@/shared/ticket-status"
import { useRouter } from "next/navigation"

interface TicketDetailProps {
  ticketId: string
  ticketData: any // The ticket data from the server
  currentUserProfile?: any // Current user profile with role info
}

export default function TicketDetail({ ticketId, ticketData, currentUserProfile }: TicketDetailProps) {
  const [isSubmitting, setIsSubmitting] = useState(false)
  const isCurrentUserTicketOwner = currentUserProfile?.id === ticketData.created_by
  const hasConfirmedResolution =
    isCurrentUserTicketOwner &&
    (Boolean(ticketData.resolution_confirmed_at) || isTicketConversationClosed(ticketData.status))
  const [isConversationClosed, setIsConversationClosed] = useState(
    isTicketConversationClosed(ticketData.status) || hasConfirmedResolution,
  )
  const [isResolutionConfirmed, setIsResolutionConfirmed] = useState(hasConfirmedResolution)
  const [isConfirmationDialogOpen, setIsConfirmationDialogOpen] = useState(false)
  const [isConfirmingResolution, setIsConfirmingResolution] = useState(false)
  const [isAutoRefreshing, setIsAutoRefreshing] = useState(false)
  const [activeTab, setActiveTab] = useState("conversation")
  const [timelineEvents, setTimelineEvents] = useState<TimelineEvent[]>([])
  const [timelineLoading, setTimelineLoading] = useState(false)
  const lastRefreshRef = useRef(Date.now())
  const isAutoRefreshingRef = useRef(false)
  const router = useRouter()

  useEffect(() => {
    const confirmedByCurrentUser =
      currentUserProfile?.id === ticketData.created_by &&
      (Boolean(ticketData.resolution_confirmed_at) || isTicketConversationClosed(ticketData.status))
    setIsResolutionConfirmed(confirmedByCurrentUser)
    setIsConversationClosed(
      isTicketConversationClosed(ticketData.status) || confirmedByCurrentUser,
    )
  }, [
    currentUserProfile?.id,
    ticketData.created_by,
    ticketData.resolution_confirmed_at,
    ticketData.status,
  ])

  useEffect(() => {
    if (isConversationClosed) return

    let active = true
    const statusInterval = setInterval(async () => {
      if (document.visibilityState !== "visible") return

      const result = await getTicketStatus(ticketId)
      if (!active) return
      if (!result.success) {
        console.error("Could not refresh conversation status:", result.error)
        return
      }

      const ownerConfirmedResolution =
        currentUserProfile?.id === ticketData.created_by &&
        Boolean(result.resolutionConfirmedAt)
      if (
        result.status !== ticketData.status ||
        ownerConfirmedResolution !== isResolutionConfirmed
      ) {
        setIsResolutionConfirmed(ownerConfirmedResolution)
        setIsConversationClosed(
          isTicketConversationClosed(result.status) || ownerConfirmedResolution,
        )
        router.refresh()
      }
    }, 10000)

    return () => {
      active = false
      clearInterval(statusInterval)
    }
  }, [
    currentUserProfile?.id,
    isConversationClosed,
    isResolutionConfirmed,
    router,
    ticketData.created_by,
    ticketData.status,
    ticketId,
  ])

  // Auto-refresh mechanism for real-time updates
  useEffect(() => {
    const autoRefreshInterval = setInterval(() => {
      // Only refresh if user hasn't interacted recently (avoid interrupting typing)
      const timeSinceLastRefresh = Date.now() - lastRefreshRef.current
      
      if (timeSinceLastRefresh > 15000 && !isSubmitting && !isAutoRefreshingRef.current) { // 15 seconds
        console.log("🔄 Auto-refreshing for new messages...")
        isAutoRefreshingRef.current = true
        setIsAutoRefreshing(true)
        router.refresh()
        lastRefreshRef.current = Date.now()
        
        // Reset auto-refreshing state after a short delay
        setTimeout(() => {
          isAutoRefreshingRef.current = false
          setIsAutoRefreshing(false)
        }, 1000)
      }
    }, 10000) // Check every 10 seconds

    return () => clearInterval(autoRefreshInterval)
  }, [router, isSubmitting])

  // Update last refresh when new messages arrive
  useEffect(() => {
    lastRefreshRef.current = Date.now()
  }, [ticketData.messages?.length])

  // Pause auto-refresh when tab is not visible
  useEffect(() => {
    const handleVisibilityChange = () => {
      if (document.visibilityState === 'visible') {
        console.log("🔄 Tab became visible, resuming auto-refresh...")
        lastRefreshRef.current = Date.now()
      }
    }

    document.addEventListener('visibilitychange', handleVisibilityChange)
    return () => document.removeEventListener('visibilitychange', handleVisibilityChange)
  }, [])

  // Helper function to generate user initials
  const generateInitials = (fullName: string) => {
    if (!fullName) return "?"
    return fullName.split(' ').map((n: string) => n[0]).join('').toUpperCase().slice(0, 2)
  }

  // Helper function to generate user color based on name
  const generateUserColor = (fullName: string, userId: string) => {
    const colors = [
      "bg-blue-500", "bg-green-500", "bg-purple-500", "bg-red-500", 
      "bg-yellow-500", "bg-indigo-500", "bg-pink-500", "bg-teal-500"
    ]
    const hash = (fullName + userId).split('').reduce((acc, char) => acc + char.charCodeAt(0), 0)
    return colors[hash % colors.length]
  }

  // Helper function to format joined date
  const formatJoinedDate = (createdAt: string) => {
    if (!createdAt) return "Inconnu"
    return new Date(createdAt).toLocaleDateString('fr-FR', { 
      year: 'numeric', 
      month: 'short' 
    })
  }

  // Transform server messages to UI format
  const messages: TicketMessage[] = ticketData.messages?.map((msg: any) => {
    // Parse attachments if they come as a string
    let attachments = []
    try {
      if (typeof msg.attachments === 'string') {
        attachments = JSON.parse(msg.attachments)
      } else if (Array.isArray(msg.attachments)) {
        attachments = msg.attachments
      }
    } catch (error) {
      console.warn('Failed to parse attachments:', msg.attachments)
      attachments = []
    }

    const senderName = msg.sender?.full_name || "Utilisateur Inconnu"
    const senderEmail = msg.sender?.email || ""
    const senderId = msg.sender?.id || msg.sender_id || ""
    // console.log("this is sample of sender", msg.sender)
    return {
      id: msg.id,
      author: {
        name: senderName,
        initials: generateInitials(senderName),
        color: generateUserColor(senderName, senderId),
        avatar: msg.sender?.avatar_url || null,
        profile: {
          name: senderName,
          email: senderEmail,
          role: msg.sender?.role || "User",
          department: msg.sender?.department || "Inconnu",
          joinedDate: formatJoinedDate(msg.sender?.created_at),
          ticketsCreated: msg.sender?.tickets_created || 0
        }
      },
      timestamp: new Date(msg.created_at).toLocaleString(),
      content: msg.content,
      contentHtml: msg.content_html || msg.content,
      attachments: attachments
    }
  }) || []

  // Get the ticket creator for reply-to
  const ticketCreator = ticketData.creator ? {
    name: ticketData.creator.full_name || "Utilisateur Inconnu",
    email: ticketData.creator.email || "",
    initials: ticketData.creator.full_name ? 
      ticketData.creator.full_name.split(' ').map((n: string) => n[0]).join('').toUpperCase() : 
      "?"
  } : null

  const markConversationClosedFromError = (error?: string) => {
    const resolutionConfirmed =
      error?.includes("résolution de ce ticket a déjà été confirmée") === true
    if (error?.includes("conversation est fermée") || resolutionConfirmed) {
      if (resolutionConfirmed) setIsResolutionConfirmed(true)
      setIsConversationClosed(true)
      router.refresh()
    }
  }

  const handleConfirmResolution = async () => {
    if (isConfirmingResolution) return

    setIsConfirmingResolution(true)
    const loadingToast = toast.loading("Confirmation de la résolution...")
    try {
      const result = await confirmTicketResolution(ticketId)
      if (!result.success) {
        toast.error(result.error, { id: loadingToast })
        return
      }

      setIsResolutionConfirmed(true)
      setIsConversationClosed(true)
      setIsConfirmationDialogOpen(false)
      if (result.warning) {
        toast.error(result.warning, { id: loadingToast })
      } else if (result.notificationError) {
        toast.error(
          `Confirmation enregistrée. ${result.notificationError}`,
          { id: loadingToast },
        )
      } else {
        toast.success("Vous avez validé la résolution de ce ticket.", { id: loadingToast })
      }
      router.refresh()
    } catch (error) {
      console.error("Error confirming ticket resolution:", error)
      toast.error("La confirmation de la résolution a échoué. Veuillez réessayer.", {
        id: loadingToast,
      })
    } finally {
      setIsConfirmingResolution(false)
    }
  }

  const handleSubmitMessage = async (content: { html: string; plainText: string; attachments?: any[] }) => {
    if (isConversationClosed || isTicketConversationClosed(ticketData.status)) {
      setIsConversationClosed(true)
      toast.error("Cette conversation est fermée. Vous ne pouvez plus envoyer de message.")
      return
    }
    if (isSubmitting || !content.plainText.trim()) return
    
    // Show loading toast
    const loadingToast = toast.loading('Envoi du message...')
    
    setIsSubmitting(true)
    try {
      console.log("📤 Submitting message:", content)
      
      // Upload attachments to Supabase Storage if any
      let attachmentData: any[] = []
      if (content.attachments && content.attachments.length > 0) {
        console.log("📁 Uploading attachments...")
        toast.loading('Téléchargement des pièces jointes...', { id: loadingToast })
        
        // Import the upload function dynamically
        const { uploadTicketAttachments } = await import("@/app/dashboard/tickets/_actions")
        
        // Extract File objects from the attachments
        const files = content.attachments.map(att => att.file).filter(Boolean)
        
        if (files.length > 0) {
          const uploadResult = await uploadTicketAttachments(ticketId, files)
          
          if (uploadResult.success) {
            attachmentData = uploadResult.attachments || []
            console.log("✅ Attachments uploaded successfully")
          } else {
            markConversationClosedFromError(uploadResult.error)
            console.error("❌ Failed to upload attachments:", uploadResult.error)
            toast.error(uploadResult.error || "Échec du téléchargement des pièces jointes", { id: loadingToast })
            return
          }
        }
      }
      
      const result = await sendTicketMessage(
        ticketId, 
        content.plainText.trim(), 
        content.html,
        attachmentData
      )
      
      if (result.success) {
        toast.success('Message envoyé avec succès! 💬', { id: loadingToast })
        if (result.statusChange) {
          toast.success(
            result.statusChange.emailSent
              ? "Statut passé à « En attente de traitement ». Email envoyé au demandeur."
              : "Statut passé à « En attente de traitement ». L'email n'a pas pu être envoyé.",
          )
        }
        
        // Clear the editor
        // Trigger immediate page refresh for real-time updates
        console.log("🔄 Refreshing page for real-time updates...")
        lastRefreshRef.current = Date.now() // Reset the auto-refresh timer
        router.refresh()
      } else {
        markConversationClosedFromError(result.error)
        console.error("Failed to send message:", result.error)
        toast.error(result.error || 'Échec de l\'envoi du message', { id: loadingToast })
      }
    } catch (error) {
      console.error("Error sending message:", error)
      toast.error('Échec de l\'envoi du message. Veuillez réessayer.', { id: loadingToast })
    } finally {
      setIsSubmitting(false)
    }
  }

  const handleTagSomeone = () => {
    console.log("Tag someone clicked")
    // In a real app, this would open a user picker
  }

  const loadTimeline = async (showLoader: boolean) => {
    if (showLoader) setTimelineLoading(true)
    try {
      const result = await getTicketTimeline(ticketId)
      if (result.success) setTimelineEvents(result.timeline)
      else console.error("Failed to fetch timeline:", result.error)
    } catch (error) {
      console.error("Error fetching timeline:", error)
    } finally {
      if (showLoader) setTimelineLoading(false)
    }
  }

  const handleTabChange = (tab: string) => {
    setActiveTab(tab)
    if (tab === "timeline" && timelineEvents.length === 0 && !timelineLoading) {
      void loadTimeline(true)
    }
  }

  useEffect(() => {
    if (activeTab !== "timeline") return
    const interval = setInterval(() => {
      if (document.visibilityState === "visible") void loadTimeline(false)
    }, 30000)
    return () => clearInterval(interval)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeTab, ticketId])

  return (
    <TooltipProvider>
      <div className="flex flex-col h-full w-full overflow-hidden bg-white">
        {/* Auto-refresh indicator */}
        {isAutoRefreshing && (
          <div className="absolute top-2 right-2 z-50 bg-blue-100 text-blue-600 px-2 py-1 rounded-md text-xs animate-pulse">
            🔄 Checking for updates...
          </div>
        )}
        
        {/* Ticket Header */}
        <div className="flex-shrink-0 overflow-x-auto">
          <TicketHeader
            ticketId={ticketId}
            title={ticketData.title || "Ticket Sans Titre"}
            createdAt={ticketData.created_at ? 
              `Créé le ${new Date(ticketData.created_at).toLocaleDateString()}` : 
              "Créé récemment"}
            status={ticketData.status || "open"}
            priority={ticketData.priority || "medium"}
            department={ticketData.department || "general"}
            resolutionConfirmed={Boolean(ticketData.resolution_confirmed_at) || isResolutionConfirmed}
            createdBy={ticketData.created_by}
            activeTab={activeTab}
            onTabChange={handleTabChange}
            currentUserProfile={currentUserProfile}
          />
        </div>

        {/* Conversation - Messages Area (flex-1 with min-h-0) */}
        {activeTab === "timeline" ? (
          <div className="flex-1 min-h-0 overflow-hidden">
            {timelineLoading ? (
              <div className="flex h-full items-center justify-center">
                <Loader className="h-8 w-8 animate-spin text-gray-500" />
                <span className="ml-2 text-gray-500">Chargement de la chronologie...</span>
              </div>
            ) : (
              <TicketTimeline
                ticketData={ticketData}
                messages={messages.map(msg => ({
                  id: msg.id,
                  timestamp: msg.timestamp,
                  content: typeof msg.content === 'string' ? msg.content : '',
                  author: {
                    name: msg.author.name
                  }
                }))}
                timelineEvents={timelineEvents}
              />
            )}
          </div>
        ) : (
        <div className="flex-1 min-h-0 flex flex-col overflow-hidden">
          {/* Messages */}
          <div className="flex-1 min-h-0 overflow-y-auto">
            <MessageList messages={messages} />
          </div>

          {ticketData.status === "resolved" &&
            isCurrentUserTicketOwner &&
            !isResolutionConfirmed && (
              <div className="flex-shrink-0 border-t bg-slate-50 px-4 py-4 text-center">
                <p className="mb-3 text-sm text-slate-600">
                  Le traitement est terminé. Validez la résolution pour fermer votre conversation.
                </p>
                <Dialog
                  open={isConfirmationDialogOpen}
                  onOpenChange={(open) => {
                    if (!isConfirmingResolution) setIsConfirmationDialogOpen(open)
                  }}
                >
                  <DialogTrigger asChild>
                    <Button type="button" disabled={isConfirmingResolution}>
                      Valider
                    </Button>
                  </DialogTrigger>
                  <DialogContent>
                    <DialogHeader>
                      <DialogTitle>Valider</DialogTitle>
                      <DialogDescription>
                        Confirmez-vous que votre problème est résolu ? Après validation,
                        vous ne pourrez plus envoyer de message dans cette conversation.
                      </DialogDescription>
                    </DialogHeader>
                    <DialogFooter>
                      <Button
                        type="button"
                        variant="outline"
                        onClick={() => setIsConfirmationDialogOpen(false)}
                        disabled={isConfirmingResolution}
                      >
                        Annuler
                      </Button>
                      <Button
                        type="button"
                        onClick={handleConfirmResolution}
                        disabled={isConfirmingResolution}
                      >
                        {isConfirmingResolution ? "Validation..." : "Valider"}
                      </Button>
                    </DialogFooter>
                  </DialogContent>
                </Dialog>
              </div>
            )}

          {ticketData.status === "resolved" &&
            currentUserProfile?.role === "admin" &&
            !isCurrentUserTicketOwner && (
              <div
                role="status"
                className="flex-shrink-0 border-t bg-slate-50 px-4 py-4 text-center text-sm text-slate-600"
              >
                {ticketData.resolution_confirmed_at
                  ? "La résolution a été validée par le demandeur."
                  : "En attente de validation par le demandeur."}
              </div>
            )}

          {isConversationClosed || isTicketConversationClosed(ticketData.status) ? (
            isResolutionConfirmed ? (
              <div
                role="status"
                className="flex-shrink-0 border-t bg-slate-50 px-4 py-4 text-center text-sm text-slate-600"
              >
                <p>
                  Vous avez confirmé la résolution de ce ticket. Votre conversation est fermée.
                </p>
              </div>
            ) : (
              <p
                role="status"
                className="flex-shrink-0 border-t bg-slate-50 px-4 py-4 text-center text-sm text-slate-600"
              >
                Cette conversation est fermée. L'envoi de nouveaux messages est désactivé.
              </p>
            )
          ) : (
            <div className="flex-shrink-0 overflow-x-auto">
              <TicketEditor
                replyTo={ticketCreator || undefined}
                placeholder={ticketCreator
                  ? `Bonjour ${ticketCreator.name.split(' ')[0]},\n\nMerci de nous avoir contactés. Comment pouvons-nous vous aider avec ce problème?\n\nCordialement`
                  : "Tapez votre message ici..."}
                onSubmit={handleSubmitMessage}
                loading={isSubmitting}
                onTagSomeone={handleTagSomeone}
              />
            </div>
          )}
        </div>
        )}
      </div>
    </TooltipProvider>
  )
}