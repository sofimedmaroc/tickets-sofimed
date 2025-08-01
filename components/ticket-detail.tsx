"use client"

import { useState } from "react"
import { TooltipProvider } from "@/components/ui/tooltip"
import { TicketHeader, MessageList, TicketEditor } from "@/components/ticketui"
import type { Participant, Message } from "@/components/ticketui/types"

export default function TicketDetail({ data }: { data: any }) {
  const [editorContent, setEditorContent] = useState("")
  const [plainTextContent, setPlainTextContent] = useState("")

  // Mock data - in a real app, this would come from props or API
  const participants: Participant[] = [
    {
      id: "1",
      name: "Dean Taylor",
      initials: "DT",
      role: "Creator",
      color: "bg-pink-500",
      canRemove: false
    },
    {
      id: "2", 
      name: "Lisa Smith",
      initials: "LS",
      role: "Support Agent",
      color: "bg-blue-500",
      canRemove: true
    },
    {
      id: "323",
      name: "John Martinez", 
      initials: "JM",
      role: "Manager",
      color: "bg-green-500",
      canRemove: true
    },
    {
      id: "4",
      name: "Anna Johnson",
      initials: "AJ", 
      role: "Sales Team",
      color: "bg-orange-500",
      canRemove: true
    },
    {
      id: "5",
      name: "Mike Wilson",
      initials: "MW",
      role: "Technical Lead", 
      color: "bg-red-500",
      canRemove: true
    }
  ]

  const messages: Message[] = [
    {
      id: "1",
      author: {
        name: "Dean Taylor",
        initials: "DT",
        color: "bg-pink-500",
        profile: {
          name: "Dean Taylor",
          email: "dean.taylor@gmail.com",
          role: "Customer",
          department: "External",
          joinedDate: "January 2024",
          ticketsCreated: 3
        }
      },
      timestamp: "23rd of June at 8 am",
      content: `Hi,

I need help to process the payment via my VISA card.

Its returning failed payment after the checkout. I need to send out this campaign within today. can you please help ASAP.

Thanks`,
      attachments: [
        {
          id: "1",
          name: "doc.pdf",
          size: "29 KB",
          type: "pdf"
        },
        {
          id: "2", 
          name: "image.jpg",
          size: "30 KB",
          type: "image"
        }
      ]
    },

  ]

  const handleRemoveParticipant = (participantId: string) => {
    console.log('Remove participant:', participantId)
    // In a real app, this would call an API to remove the participant
  }

  const handleSubmitMessage = (content: { html: string; plainText: string }) => {
    console.log("Submitting content:", content)
    // In a real app, this would send the message to the API
  }

  const handleTagSomeone = () => {
    console.log("Tag someone clicked")
    // In a real app, this would open a user picker
  }

  return (
    <TooltipProvider>
      <div className="flex-1 bg-white relative">
        {/* Ticket Header */}
        <TicketHeader
          title="Help needed for payment failure"
          createdAt="Created 2 hours ago"
          status="open"
          priority="high"
          department="sales"
          participants={participants}
          onRemoveParticipant={handleRemoveParticipant}
        />

        {/* Conversation Thread */}
        <MessageList messages={messages} />

        {/* Fixed Editor */}
        <TicketEditor
          replyTo={{
            name: "Dean Taylor",
            email: "dean.taylor@gmail.com",
            initials: "L"
          }}
          placeholder="Hi Dean,

Thank you for contacting us. We sure can help you. Shall we schedule a call tomorrow around 12.00pm. We can help you better if we are on a call.

Please let us know your availability.

Thanks
Lisa"
          onSubmit={handleSubmitMessage}
          onTagSomeone={handleTagSomeone}
        />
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