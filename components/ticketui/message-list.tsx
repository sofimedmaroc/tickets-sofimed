"use client"

import { ScrollArea } from "@/components/ui/scroll-area"
import { Separator } from "@/components/ui/separator"
import { MessageItem } from "./message-item"

interface Message {
  id: string
  author: {
    name: string
    initials: string
    color: string
    profile?: {
      name: string
      email: string
      role: string
      department: string
      joinedDate: string
      ticketsCreated: number
    }
  }
  timestamp: string
  content: string | React.ReactNode
  contentHtml: string
  attachments?: Array<{
    id: string
    name: string
    size: string
    type: "pdf" | "image" | "document"
    url?: string
  }>
}

interface MessageListProps {
  messages: Message[]
  height?: string
  className?: string
}

export function MessageList({ 
  messages, 
  height = "h-[calc(100vh-450px)]",
  className = "" 
}: MessageListProps) {
  // console.log(messages)
  return (
    <ScrollArea className={`${height} rounded-md w-full ${className}`}>
      <div className="overflow-y-auto p-4 space-y-4">
        {messages.map((message, index) => (
          <div key={message.id}>
            <MessageItem
              id={message.id}
              author={message.author}
              timestamp={message.timestamp}
              content={message.contentHtml}
              attachments={message.attachments}
            />
            {index < messages.length - 1 && <Separator className="my-4" />}
          </div>
        ))}
      </div>
    </ScrollArea>
  )
}