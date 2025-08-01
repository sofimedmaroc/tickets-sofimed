"use client"

import { Avatar, AvatarFallback } from "@/components/ui/avatar"
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip"
import { Button } from "@/components/ui/button"
import { User, Clock, Paperclip, Download, Mail, UserCircle, Building, Calendar, TicketIcon } from "lucide-react"

interface UserProfile {
  name: string
  email: string
  role: string
  department: string
  joinedDate: string
  ticketsCreated: number
}

interface Attachment {
  id: string
  name: string
  size: string
  type: "pdf" | "image" | "document"
  url?: string
}

interface MessageItemProps {
  id: string
  author: {
    name: string
    initials: string
    color: string
    profile?: UserProfile
  }
  timestamp: string
  content: string | React.ReactNode
  attachments?: Attachment[]
  className?: string
}

export function MessageItem({
  author,
  timestamp,
  content,
  attachments,
  className = ""
}: MessageItemProps) {
  const renderAttachmentIcon = (type: string) => {
    switch (type) {
      case "pdf":
        return (
          <div className="w-8 h-8 bg-red-500 rounded-sm flex items-center justify-center flex-shrink-0">
            <span className="text-white text-xs font-bold">PDF</span>
          </div>
        )
      case "image":
        return (
          <div className="w-8 h-8 bg-white border border-gray-200 rounded-sm flex items-center justify-center flex-shrink-0 overflow-hidden">
            {/* Placeholder for image preview */}
          </div>
        )
      default:
        return (
          <div className="w-8 h-8 bg-blue-500 rounded-sm flex items-center justify-center flex-shrink-0">
            <span className="text-white text-xs font-bold">DOC</span>
          </div>
        )
    }
  }

  return (
    <div className={`space-y-4 ${className}`}>
      {/* Message Header */}
      <div className="flex items-center gap-3">
        <Avatar className="w-10 h-10 ring-2 ring-gray-200 ring-offset-1">
          <AvatarFallback className={`${author.color} text-white font-semibold`}>
            {author.initials}
          </AvatarFallback>
        </Avatar>
        <div className="flex-1">
          <div className="flex items-center gap-2">
            {/* <User className="h-4 w-4 text-gray-600" /> */}
            {author.profile ? (
              <Tooltip>
                <TooltipTrigger asChild>
                  <span className="font-semibold text-gray-900 cursor-pointer pr-2 rounded-md hover:bg-gray-100">
                    {author.name}
                  </span>
                </TooltipTrigger>
                <TooltipContent side="top" className="max-w-sm bg-gray-900 border-gray-700 text-white p-4">
                  <div className="space-y-3">
                    {/* Header */}
                    <div className="flex items-center gap-2 pb-2 border-b border-gray-700">
                      <Avatar className="w-8 h-8">
                        <AvatarFallback className={`${author.color} text-white font-semibold text-sm`}>
                          {author.initials}
                        </AvatarFallback>
                      </Avatar>
                      <div>
                        <div className="font-semibold text-white">{author.profile.name}</div>
                        <div className="text-xs text-gray-400">Customer Profile</div>
                      </div>
                    </div>

                    {/* Contact Info */}
                    <div className="space-y-2">
                      <div className="flex items-center gap-2 text-sm">
                        <Mail className="h-4 w-4 text-blue-400" />
                        <span className="text-gray-300">{author.profile.email}</span>
                      </div>

                      <div className="flex items-center gap-2 text-sm">
                        <UserCircle className="h-4 w-4 text-green-400" />
                        <span className="text-gray-300">{author.profile.role}</span>
                      </div>

                      <div className="flex items-center gap-2 text-sm">
                        <Building className="h-4 w-4 text-purple-400" />
                        <span className="text-gray-300">{author.profile.department}</span>
                      </div>

                      <div className="flex items-center gap-2 text-sm">
                        <Calendar className="h-4 w-4 text-orange-400" />
                        <span className="text-gray-300">Joined {author.profile.joinedDate}</span>
                      </div>

                      <div className="flex items-center gap-2 text-sm">
                        <TicketIcon className="h-4 w-4 text-yellow-400" />
                        <span className="text-gray-300">{author.profile.ticketsCreated} Tickets Created</span>
                      </div>
                    </div>
                  </div>
                </TooltipContent>
              </Tooltip>
            ) : (
              <span className="font-semibold text-gray-900">{author.name}</span>
            )}
          </div>
          <div className="flex items-center gap-1 mt-1">
            <Clock className="h-3 w-3 text-gray-500" />
            <span className="text-sm text-gray-600">{timestamp}</span>
          </div>
        </div>
      </div>

      {/* Message Content */}
      <div className="ml-13 py-2">
        <div className="space-y-2 text-gray-700 leading-relaxed">
          {typeof content === 'string' ? (
            content.split('\n').map((paragraph, index) => (
              <p key={index} className={paragraph.trim().startsWith('Hi') || paragraph.trim().startsWith('Thanks') ? 'text-gray-900' : ''}>
                {paragraph}
              </p>
            ))
          ) : (
            content
          )}
        </div>
      </div>

      {/* Attachments */}
      {attachments && attachments.length > 0 && (
        <div className="ml-13">
          <div className="flex items-center gap-2 mb-2">
            <Paperclip className="h-4 w-4 text-blue-600" />
            <span className="text-sm font-semibold text-gray-900">{attachments.length} Attachment{attachments.length > 1 ? 's' : ''}</span>
            <div className="h-px bg-gray-200 flex-1 ml-2"></div>
          </div>
          <div className="flex gap-2">
            {attachments.map((attachment) => (
              <div key={attachment.id} className="bg-blue-50 border border-blue-200 rounded-md p-2 w-48">
                <div className="flex items-center gap-2">
                  {renderAttachmentIcon(attachment.type)}
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-semibold text-gray-900 truncate">{attachment.name}</p>
                    <p className="text-xs text-gray-600">{attachment.size}</p>
                  </div>
                  <Button 
                    variant="ghost" 
                    size="sm" 
                    className="h-8 w-8 p-0 cursor-pointer text-blue-600 hover:text-blue-700 hover:bg-blue-100"
                    onClick={() => attachment.url && window.open(attachment.url, '_blank')}
                  >
                    <Download className="h-4 w-4" />
                  </Button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  )
}