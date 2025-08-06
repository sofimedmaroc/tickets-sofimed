"use client"

import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar"
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip"
import { Button } from "@/components/ui/button"
import { User, Clock, Paperclip, Download, Mail, UserCircle, Building, Calendar, TicketIcon, FileText, Image, Music, Video, Archive, File } from "lucide-react"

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
  type: string
  url?: string
}

interface MessageItemProps {
  id: string
  author: {
    name: string
    initials: string
    color: string
    avatar?: string | null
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
  const getFileTypeInfo = (type: string, name: string) => {
    const lowerType = type.toLowerCase()
    const extension = name.split('.').pop()?.toLowerCase() || ''

    // PDFs
    if (lowerType.includes('pdf') || extension === 'pdf') {
      return { label: 'PDF', iconBg: 'bg-red-500', containerBg: 'bg-red-50', containerBorder: 'border-red-200' }
    }
    
    // Word Documents
    if (lowerType.includes('word') || lowerType.includes('document') || ['doc', 'docx'].includes(extension)) {
      return { label: 'DOC', iconBg: 'bg-blue-600', containerBg: 'bg-blue-50', containerBorder: 'border-blue-200' }
    }
    
    // Excel/Spreadsheets
    if (lowerType.includes('excel') || lowerType.includes('spreadsheet') || ['xls', 'xlsx', 'csv'].includes(extension)) {
      return { label: 'XLS', iconBg: 'bg-green-600', containerBg: 'bg-green-50', containerBorder: 'border-green-200' }
    }
    
    // PowerPoint
    if (lowerType.includes('powerpoint') || lowerType.includes('presentation') || ['ppt', 'pptx'].includes(extension)) {
      return { label: 'PPT', iconBg: 'bg-orange-600', containerBg: 'bg-orange-50', containerBorder: 'border-orange-200' }
    }
    
    // Images
    if (lowerType.includes('image/') || ['png', 'jpg', 'jpeg', 'gif', 'bmp', 'webp', 'svg'].includes(extension)) {
      return { label: 'IMG', iconBg: 'bg-indigo-500', containerBg: 'bg-indigo-50', containerBorder: 'border-indigo-200', isImage: true }
    }
    
    // Audio
    if (lowerType.includes('audio/') || ['mp3', 'wav', 'ogg', 'flac', 'm4a'].includes(extension)) {
      return { label: 'AUD', iconBg: 'bg-pink-500', containerBg: 'bg-pink-50', containerBorder: 'border-pink-200' }
    }
    
    // Video
    if (lowerType.includes('video/') || ['mp4', 'avi', 'mov', 'wmv', 'mkv', 'webm'].includes(extension)) {
      return { label: 'VID', iconBg: 'bg-indigo-500', containerBg: 'bg-indigo-50', containerBorder: 'border-indigo-200' }
    }
    
    // Archives
    if (['zip', 'rar', '7z', 'tar', 'gz'].includes(extension)) {
      return { label: 'ZIP', iconBg: 'bg-purple-600', containerBg: 'bg-purple-50', containerBorder: 'border-purple-200' }
    }
    
    // Text files
    if (lowerType.includes('text/') || ['txt', 'md', 'rtf'].includes(extension)) {
      return { label: 'TXT', iconBg: 'bg-gray-600', containerBg: 'bg-gray-50', containerBorder: 'border-gray-200' }
    }
    
    // Default
    return { label: 'FILE', iconBg: 'bg-slate-500', containerBg: 'bg-slate-50', containerBorder: 'border-slate-200' }
  }

  const renderAttachmentIcon = (attachment: Attachment) => {
    const fileInfo = getFileTypeInfo(attachment.type, attachment.name)
    
    // For images, show preview instead of icon
    if (fileInfo.isImage && attachment.url) {
      return (
        <div className="w-8 h-8 rounded-sm overflow-hidden flex-shrink-0 border border-gray-200">
          <img 
            src={attachment.url} 
            alt={attachment.name}
            className="w-full h-full object-cover"
            onError={(e) => {
              // Fallback to icon if image fails to load
              const target = e.target as HTMLImageElement;
              const parent = target.parentElement;
              if (parent) {
                parent.innerHTML = `<div class="w-full h-full ${fileInfo.iconBg} flex items-center justify-center"><span class="text-white text-xs font-bold">${fileInfo.label}</span></div>`;
              }
            }}
          />
        </div>
      )
    }
    
    return (
      <div className={`w-8 h-8 ${fileInfo.iconBg} rounded-sm flex items-center justify-center flex-shrink-0`}>
        <span className="text-white text-xs font-bold">{fileInfo.label}</span>
      </div>
    )
  }

  return (
    <div className={`space-y-4 ${className}`}>
      {/* Message Header */}
      <div className="flex items-center gap-3">
        <Avatar className="w-10 h-10 ring-2 ring-gray-200 ring-offset-1">
          {author.avatar && (
            <AvatarImage src={author.avatar} alt={author.name} />
          )}
          <AvatarFallback className={`${author.color} text-white font-semibold`}>
            {author.initials}
          </AvatarFallback>
        </Avatar>
        <div className="flex-1">
          <div className="flex items-center gap-2">
            <User className="h-4 w-4 text-gray-600" />
            {author.profile ? (
              <Tooltip>
                <TooltipTrigger asChild>
                  <span className="font-semibold text-gray-900 cursor-pointer  rounded-md ">
                    {author.name}
                  </span>
                </TooltipTrigger>
                <TooltipContent side="top" className="max-w-sm bg-gray-900 border-gray-700 text-white p-4">
                  <div className="space-y-3">
                    {/* Header */}
                    <div className="flex items-center gap-2 pb-2 border-b border-gray-700">
                      <Avatar className="w-8 h-8">
                        {author.avatar && (
                          <AvatarImage src={author.avatar} alt={author.name} />
                        )}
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
            <div dangerouslySetInnerHTML={{ __html: content }} />
          ) : (
            content
          )}
        </div>
      </div>

      {/* Attachments */}
      {attachments && attachments.length > 0 && (
        <div className="ml-13">
          <div className="flex items-center gap-2 mb-3">
            <Paperclip className="h-4 w-4 text-blue-600" />
            <span className="text-sm font-semibold text-gray-900">{attachments.length} Attachment{attachments.length > 1 ? 's' : ''}</span>
            <div className="h-px bg-gray-200 flex-1 ml-2"></div>
          </div>
          <div className="flex gap-2">
            {attachments.map((attachment) => {
              const fileInfo = getFileTypeInfo(attachment.type, attachment.name)
              return (
                <div key={attachment.id} className={`${fileInfo.containerBg} border ${fileInfo.containerBorder} rounded-md p-2 w-48`}>
                  <div className="flex items-center gap-2">
                    {renderAttachmentIcon(attachment)}
                    <div className="flex-1 min-w-0">
                      <p className="text-sm font-semibold text-gray-900 truncate">{attachment.name}</p>
                      <p className="text-xs text-gray-600">{attachment.size}</p>
                    </div>
                    <Button 
                      variant="ghost" 
                      size="sm" 
                      className="h-8 w-8 p-0 cursor-pointer text-blue-600 hover:text-blue-700 hover:bg-white/50"
                      onClick={() => attachment.url && window.open(attachment.url, '_blank')}
                    >
                      <Download className="h-4 w-4" />
                    </Button>
                  </div>
                </div>
              )
            })}
          </div>
        </div>
      )}
    </div>
  )
}