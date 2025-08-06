"use client"

import { useState } from "react"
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
}

export default function TicketDetail({ ticketId, ticketData }: TicketDetailProps) {
  const [editorContent, setEditorContent] = useState("")
  const [plainTextContent, setPlainTextContent] = useState("")
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [activeTab, setActiveTab] = useState("conversation")
  const [timelineEvents, setTimelineEvents] = useState<TimelineEvent[]>([])
  const [timelineLoading, setTimelineLoading] = useState(false)
  const router = useRouter()

  // Debug: Log the raw message data
  console.log("🔍 Raw ticketData.messages:", ticketData.messages)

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

    return {
      id: msg.id,
      author: {
        name: msg.sender?.full_name || "Unknown User",
        initials: msg.sender?.full_name ? 
          msg.sender.full_name.split(' ').map((n: string) => n[0]).join('').toUpperCase() : 
          "?",
        color: "bg-blue-500", // You can enhance this with dynamic colors
        profile: {
          name: msg.sender?.full_name || "Unknown User",
          email: msg.sender?.email || "",
          role: msg.sender?.role || "User",
          department: msg.sender?.department || "Unknown",
          joinedDate: "N/A", // Can be calculated from user creation date if available
          ticketsCreated: 0 // Would need separate query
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
    name: ticketData.creator.full_name || "Unknown User",
    email: ticketData.creator.email || "",
    initials: ticketData.creator.full_name ? 
      ticketData.creator.full_name.split(' ').map((n: string) => n[0]).join('').toUpperCase() : 
      "?"
  } : null

  const handleSubmitMessage = async (content: { html: string; plainText: string; attachments?: any[] }) => {
    if (isSubmitting || !content.plainText.trim()) return
    
    setIsSubmitting(true)
    try {
      console.log("📤 Submitting message:", content)
      
      // Upload attachments to Supabase Storage if any
      let attachmentData: any[] = []
      if (content.attachments && content.attachments.length > 0) {
        console.log("📁 Uploading attachments...")
        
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
            // You might want to show an error message to the user here
            throw new Error(uploadResult.error || "Failed to upload attachments")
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
        // Clear the editor
        setEditorContent("")
        setPlainTextContent("")
        
        // Refresh the page to show the new message
        router.refresh()
      } else {
        console.error("Failed to send message:", result.error)
        // You could show a toast notification here
      }
    } catch (error) {
      console.error("Error sending message:", error)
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
        {/* Ticket Header */}
        <TicketHeader
          ticketId={ticketId}
          title={ticketData.title || "Untitled Ticket"}
          createdAt={ticketData.created_at ? 
            `Created ${new Date(ticketData.created_at).toLocaleDateString()}` : 
            "Created recently"}
          status={ticketData.status || "open"}
          priority={ticketData.priority || "medium"}
          department={ticketData.department || "general"}
          activeTab={activeTab}
          onTabChange={handleTabChange}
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
                `Hi ${ticketCreator.name.split(' ')[0]},\n\nThank you for contacting us. How can we help you with this issue?\n\nBest regards` :
                "Type your message here..."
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
                <span className="ml-2 text-gray-500">Loading timeline...</span>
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