"use client"

import { useState, useEffect, useRef } from "react"
import toast from "react-hot-toast"
import { TooltipProvider } from "@/components/ui/tooltip"
import { TicketHeader, MessageList, TicketEditor } from "@/components/ticketui"
import { TicketTimeline } from "@/components/ticketui/ticket-timeline"
import type { Message as TicketMessage } from "@/components/ticketui/types"
import { sendTicketMessage } from "@/app/dashboard/tickets/_actions"
import { getTicketTimeline, type TimelineEvent } from "@/app/dashboard/tickets/_timeline-actions"
import { useRouter } from "next/navigation"
import { Loader } from "lucide-react"

interface TicketDetailProps {
  ticketId: string
  ticketData: any // The ticket data from the server
  currentUserProfile?: any // Current user profile with role info
}

export default function TicketDetail({ ticketId, ticketData, currentUserProfile }: TicketDetailProps) {
  const [editorContent, setEditorContent] = useState("")
  const [plainTextContent, setPlainTextContent] = useState("")
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [activeTab, setActiveTab] = useState("conversation")
  const [timelineEvents, setTimelineEvents] = useState<TimelineEvent[]>([])
  const [timelineLoading, setTimelineLoading] = useState(false)
  const [isAutoRefreshing, setIsAutoRefreshing] = useState(false)
  const lastRefreshRef = useRef(Date.now())
  const isAutoRefreshingRef = useRef(false)
  const router = useRouter()

  // Debug: Log the raw message data
  console.log("🔍 Raw ticketData.messages:", ticketData.messages)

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

  const handleSubmitMessage = async (content: { html: string; plainText: string; attachments?: any[] }) => {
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
        
        // Clear the editor
        setEditorContent("")
        setPlainTextContent("")
        
        // Trigger immediate page refresh for real-time updates
        console.log("🔄 Refreshing page for real-time updates...")
        lastRefreshRef.current = Date.now() // Reset the auto-refresh timer
        router.refresh()
      } else {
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

  // Load timeline events when switching to timeline tab
  const handleTabChange = async (tab: string) => {
    console.log('🔄 Tab changed to:', tab)
    setActiveTab(tab)
    
    if (tab === "timeline" && timelineEvents.length === 0 && !timelineLoading) {
      console.log('📡 Fetching timeline events for ticket:', ticketId)
      setTimelineLoading(true)
      try {
        const result = await getTicketTimeline(ticketId)
        console.log('📊 Timeline result:', result)
        if (result.success) {
          console.log('✅ Timeline events loaded:', result.timeline.length)
          setTimelineEvents(result.timeline)
        } else {
          console.error("❌ Failed to fetch timeline:", result.error)
        }
      } catch (error) {
        console.error("💥 Error fetching timeline:", error)
      } finally {
        setTimelineLoading(false)
      }
    }
  }

  return (
    <TooltipProvider>
      <div className="flex-1 bg-white relative">
        {/* Auto-refresh indicator */}
        {isAutoRefreshing && (
          <div className="absolute top-2 right-2 z-50 bg-blue-100 text-blue-600 px-2 py-1 rounded-md text-xs animate-pulse">
            🔄 Checking for updates...
          </div>
        )}
        
        {/* Ticket Header */}
        <TicketHeader
          ticketId={ticketId}
          title={ticketData.title || "Ticket Sans Titre"}
          createdAt={ticketData.created_at ? 
            `Créé le ${new Date(ticketData.created_at).toLocaleDateString()}` : 
            "Créé récemment"}
          status={ticketData.status || "open"}
          priority={ticketData.priority || "medium"}
          department={ticketData.department || "general"}
          activeTab={activeTab}
          onTabChange={handleTabChange}
          createdBy={ticketData.created_by}
          currentUserProfile={currentUserProfile}
        />

        {/* Tab Content */}
        {activeTab === "conversation" ? (
          <>
            {/* Conversation Thread */}
            <MessageList messages={messages} />

            {/* Fixed Editor */}
            <TicketEditor
              replyTo={ticketCreator || undefined}
              placeholder={ticketCreator ? 
                `Bonjour ${ticketCreator.name.split(' ')[0]},\n\nMerci de nous avoir contactés. Comment pouvons-nous vous aider avec ce problème?\n\nCordialement` :
                "Tapez votre message ici..."
              }
              onSubmit={handleSubmitMessage}
              loading={isSubmitting}
              onTagSomeone={handleTagSomeone}
            />
          </>
        ) : (
          /* Timeline View */
          <div className="flex-1 h-[calc(100vh-200px)]">
            {timelineLoading ? (
              <div className="flex items-center justify-center h-full">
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
        )}

      </div>
    </TooltipProvider>
  )
}
{/* Debug Output */ }
{/* <div className="mt-4 p-4 bg-gray-50 rounded-lg text-xs">
                <h4 className="font-semibold mb-2">HTML Output (for storage):</h4>
                <pre className="whitespace-pre-wrap text-gray-600 mb-4">{editorContent}</pre>
                <h4 className="font-semibold mb-2">Plain Text:</h4>
                <pre className="whitespace-pre-wrap text-gray-600">{plainTextContent}</pre>
              </div> */}