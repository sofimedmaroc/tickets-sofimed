"use client"

import { ScrollArea } from "@/components/ui/scroll-area"
import { Separator } from "@/components/ui/separator"
import { MessageItem } from "./message-item"
import { Message } from "./types"

interface MessageListProps {
  messages: Message[]
  height?: string
  className?: string
}

export function MessageList({ 
  messages, 
  className = "" 
}: MessageListProps) {
  return (
    <div className={`w-full h-full overflow-y-auto ${className}`}>
      <div className="p-4 space-y-4">
        {messages.length === 0 ? (
          <div className="flex flex-col items-center justify-center h-32 text-slate-500">
            <p className="text-sm">Aucun message pour le moment</p>
          </div>
        ) : (
          messages.map((message, index) => (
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
          ))
        )}
      </div>
    </div>
  )
}