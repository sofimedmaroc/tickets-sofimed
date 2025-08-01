"use client"

import { useState } from "react"
import { Avatar, AvatarImage, AvatarFallback } from "@/components/ui/avatar"
import { Button } from "@/components/ui/button"
import { AtSign, Send, Paperclip, Camera, Smile } from "lucide-react"
import { RichTextEditor } from "@/components/rich-text-editor"
import { AIInput, AIInputToolbar, AIInputTools, AIInputButton, AIInputSubmit } from "@/components/ai-input"

interface ReplyTarget {
  name: string
  email: string
  avatar?: string
  initials?: string
}

interface TicketEditorProps {
  replyTo?: ReplyTarget
  placeholder?: string
  onSubmit?: (content: { html: string; plainText: string }) => void
  onCancel?: () => void
  onTagSomeone?: () => void
  minHeight?: number
  maxHeight?: number
  className?: string
}

export function TicketEditor({
  replyTo,
  placeholder = "Type your message...",
  onSubmit,
  onCancel,
  onTagSomeone,
  minHeight = 120,
  maxHeight = 300,
  className = ""
}: TicketEditorProps) {
  const [editorContent, setEditorContent] = useState("")
  const [plainTextContent, setPlainTextContent] = useState("")

  const handleEditorChange = (htmlContent: string, plainText: string) => {
    setEditorContent(htmlContent)
    setPlainTextContent(plainText)
  }

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault()
    onSubmit?.({
      html: editorContent,
      plainText: plainTextContent
    })
    // Reset editor
    setEditorContent("")
    setPlainTextContent("")
  }

  return (
    <div className={`inset-0 pointer-events-none z-10 rounded-lg ${className}`}>
      <div className="h-full flex flex-col justify-end">
        <div className="pointer-events-auto border-t bg-sidebar p-4 shadow-lg">
          <div className="space-y-3">
            {/* Reply To Section */}
            {replyTo && (
              <div className="flex items-center gap-2 text-sm text-gray-600">
                <Avatar className="w-5 h-5">
                  {replyTo.avatar ? (
                    <AvatarImage src={replyTo.avatar} />
                  ) : null}
                  <AvatarFallback className="text-xs">
                    {replyTo.initials || replyTo.name.charAt(0).toUpperCase()}
                  </AvatarFallback>
                </Avatar>
                <span>Reply to:</span>
                <span className="font-medium">{replyTo.name} ({replyTo.email})</span>
                {onCancel && (
                  <Button variant="ghost" size="sm" className="h-5 w-5 p-0 ml-1" onClick={onCancel}>
                    <span className="text-gray-400 text-xs">×</span>
                  </Button>
                )}
                {onTagSomeone && (
                  <Button 
                    variant="ghost" 
                    size="sm" 
                    className="h-5 px-2 ml-2 text-blue-600 hover:text-blue-700"
                    onClick={onTagSomeone}
                  >
                    <AtSign className="h-3 w-3 mr-1" />
                    <span className="text-xs">Tag someone</span>
                  </Button>
                )}
              </div>
            )}

            {/* Rich Text Editor */}
            <AIInput className="space-y-0" onSubmit={handleSubmit}>
              <RichTextEditor
                placeholder={placeholder}
                minHeight={minHeight}
                maxHeight={maxHeight}
                onChange={handleEditorChange}
                value={editorContent}
              />

              {/* Toolbar */}
              <AIInputToolbar className="rounded-t-none rounded-b-xl bg-white border-t-0 border-gray-200 border shadow-sm">
                <AIInputTools>
                  <AIInputButton>
                    <Paperclip className="h-4 w-4" />
                    Attach
                  </AIInputButton>
                  <AIInputButton>
                    <Camera className="h-4 w-4" />
                    Image
                  </AIInputButton>
                  <AIInputButton>
                    <Smile className="h-4 w-4" />
                    Emoji
                  </AIInputButton>
                </AIInputTools>

                <div className="flex items-center gap-2">
                  <span className="text-xs text-gray-500">Cmd+Enter to send</span>
                  <AIInputSubmit className="bg-blue-600 hover:bg-blue-700 w-26 cursor-pointer">
                    <Send className="h-4 w-4" />
                    Send
                  </AIInputSubmit>
                </div>
              </AIInputToolbar>
            </AIInput>
          </div>
        </div>
      </div>
    </div>
  )
}