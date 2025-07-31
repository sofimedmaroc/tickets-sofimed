"use client"

import type React from "react"

import { useState } from "react"
import { Button } from "@/components/ui/button"
import { Card } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar"
import { Paperclip, Smile, Camera, Download } from "lucide-react"
import { Separator } from "@/components/ui/separator"
// import { AIInput, AIInputToolbar, AIInputTools, AIInputButton, AIInputSubmit } from "./ai-input"
import { AtSign, Send } from "lucide-react"
import { RichTextEditor } from "./rich-text-editor"
import { AIInput, AIInputToolbar, AIInputTools, AIInputButton, AIInputSubmit } from "./ai-input"

export default function TicketDetail() {
  const [editorContent, setEditorContent] = useState("")
  const [plainTextContent, setPlainTextContent] = useState("")

  const handleEditorChange = (htmlContent: string, plainText: string) => {
    setEditorContent(htmlContent)
    setPlainTextContent(plainText)
    console.log("HTML Content:", htmlContent)
    console.log("Plain Text:", plainText)
  }

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault()
    console.log("Submitting content:")
    console.log("HTML:", editorContent)
    console.log("Plain Text:", plainTextContent)

    // Here you would typically send the HTML content to your backend
    // The HTML is ready to be stored in a database
  }

  return (
    <div className="flex-1 bg-white">
      {/* Ticket Header */}
      <div className="border-b p-6">
        <div className="flex items-center gap-3 mb-4">
          <Badge variant="outline" className="text-green-600 border-green-600">
            Open
          </Badge>
          <Badge variant="destructive">High Priority</Badge>
          <Badge variant="outline" className="text-orange-600 border-orange-600">
            Sales Department
          </Badge>
        </div>
        <h1 className="text-xl font-semibold text-gray-900">Help needed for payment failure</h1>
      </div>

      {/* Conversation Thread */}
      <div className="p-6 space-y-6">
        {/* Original Message */}
        <div className="space-y-4">
          <div className="flex items-start gap-3">
            <Avatar className="w-10 h-10">
              <AvatarFallback className="bg-pink-100 text-pink-600 font-medium">DT</AvatarFallback>
            </Avatar>
            <div className="flex-1">
              <div className="flex items-center gap-2 mb-1">
                <span className="font-medium text-gray-900">Dean Taylor</span>
                <span className="text-sm text-gray-500">23rd of June at 8 am</span>
              </div>
              <div className="space-y-3 text-gray-700">
                <p>Hi,</p>
                <p>I need help to process the payment via my VISA card.</p>
                <p>
                  Its returning failed payment after the checkout. I need to send out this campaign within today. can
                  you please help ASAP.
                </p>
                <p>Thanks</p>
              </div>
            </div>
          </div>

          {/* Attachments */}
          <div className="ml-13">
            <p className="text-sm font-medium text-gray-900 mb-3">2 Attachments</p>
            <div className="flex gap-3">
              <div className="bg-blue-50 border border-blue-200 rounded-md p-2  w-56 ">
                <div className="flex items-center gap-3">
                  <div className="w-12 h-12 bg-red-500 rounded-sm flex items-center justify-center flex-shrink-0">
                    <span className="text-white text-sm font-bold">PDF</span>
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-semibold text-gray-900 truncate">doc.pdf</p>
                    <p className="text-xs text-gray-600">29 KB</p>
                  </div>
                  <Button variant="ghost" size="sm" className="h-10 w-10 p-0 cursor-pointer text-blue-600 hover:text-blue-700 hover:bg-blue-100">
                    <Download className="h-6 w-6" />
                  </Button>
                </div>
              </div>

              <div className="bg-blue-50 border border-blue-200 rounded-md p-2 w-56">
                <div className="flex items-center gap-3">
                  <div className="w-12 h-12 bg-white border border-gray-200 rounded-sm flex items-center justify-center flex-shrink-0 overflow-hidden">
                    {/* <div className="w-8 h-8 bg-gradient-to-br from-red-400 to-orange-400 rounded-sm flex items-center justify-center">
                      <span className="text-white text-xs font-medium">Payment Failed</span>
                    </div> */}
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-semibold text-gray-900 truncate">image.jpg</p>
                    <p className="text-xs text-gray-600">30 KB</p>
                  </div>
                  <Button variant="ghost" size="sm" className="h-10 w-10 p-0 cursor-pointer text-blue-600 hover:text-blue-700 hover:bg-blue-100">
                    <Download className="h-6 w-6" />
                  </Button>
                </div>
              </div>
            </div>
          </div>
        </div>

        <Separator />

        {/* Reply Section */}
        <div className="space-y-4">
          <div className="flex items-center gap-2 text-sm text-gray-600">
            <Avatar className="w-6 h-6">
              <AvatarImage src="/placeholder.svg?height=24&width=24" />
              <AvatarFallback className="text-xs">L</AvatarFallback>
            </Avatar>
            <span>Reply to:</span>
            <span className="font-medium">Dean Taylor (dean.taylor@gmail.com)</span>
            <Button variant="ghost" size="sm" className="h-6 w-6 p-0 ml-1">
              <span className="text-gray-400">×</span>
            </Button>
            <Button variant="ghost" size="sm" className="h-6 px-2 ml-2 text-blue-600 hover:text-blue-700">
              <AtSign className="h-3 w-3 mr-1" />
              <span className="text-xs">Tag someone</span>
            </Button>
          </div>

          {/* Enhanced Reply Composer */}
          <AIInput className="space-y-0" onSubmit={handleSubmit}>
            <RichTextEditor
              placeholder="Hi Dean,

Thank you for contacting us. We sure can help you. Shall we schedule a call tomorrow around 12.00pm. We can help you better if we are on a call.

Please let us know your availability.

Thanks
Lisa"
              minHeight={150}
              maxHeight={600}
              onChange={handleEditorChange}
            />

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
                <AIInputSubmit className="bg-blue-600 hover:bg-blue-700">
                  <Send className="h-4 w-4" />
                  Send
                </AIInputSubmit>
              </div>
            </AIInputToolbar>
          </AIInput>

          {/* Debug Output */}
          <div className="mt-4 p-4 bg-gray-50 rounded-lg text-xs">
            <h4 className="font-semibold mb-2">HTML Output (for storage):</h4>
            <pre className="whitespace-pre-wrap text-gray-600 mb-4">{editorContent}</pre>
            <h4 className="font-semibold mb-2">Plain Text:</h4>
            <pre className="whitespace-pre-wrap text-gray-600">{plainTextContent}</pre>
          </div>
        </div>
      </div>
    </div>
  )
}
