"use client"

import { useState, useRef } from "react"
import { Avatar, AvatarImage, AvatarFallback } from "@/components/ui/avatar"
import { Button } from "@/components/ui/button"
import { AtSign, Send, Paperclip, Camera, Smile, X, FileText, File, Upload, Loader2, Loader } from "lucide-react"
import { RichTextEditor } from "@/components/rich-text-editor"
import { AIInput, AIInputToolbar, AIInputTools, AIInputButton, AIInputSubmit } from "@/components/ai-input"
import { useDropzone } from "react-dropzone"

interface ReplyTarget {
  name: string
  email: string
  avatar?: string
  initials?: string
}

interface AttachmentFile {
  id: string
  file: File
  name: string
  size: string
  type: string
  preview?: string
  url?: string
  path?: string
}

interface TicketEditorProps {
  replyTo?: ReplyTarget
  placeholder?: string
  onSubmit?: (content: { html: string; plainText: string; attachments: AttachmentFile[] }) => void
  onCancel?: () => void
  onTagSomeone?: () => void
  minHeight?: number
  maxHeight?: number
  className?: string
  loading?: boolean
}

export function TicketEditor({
  replyTo,
  placeholder = "Tapez votre message...",
  onSubmit,
  onCancel,
  onTagSomeone,
  minHeight = 120,
  maxHeight = 300,
  className = "",
  loading = false
}: TicketEditorProps) {
  const [editorContent, setEditorContent] = useState("")
  const [plainTextContent, setPlainTextContent] = useState("")
  const [attachments, setAttachments] = useState<AttachmentFile[]>([])
  const [showAttachmentDropdown, setShowAttachmentDropdown] = useState(false)
  const [editorKey, setEditorKey] = useState(0) // Force re-render for clearing
  const fileInputRef = useRef<HTMLInputElement>(null)

  // Utility function to format file size
  const formatFileSize = (bytes: number): string => {
    if (bytes === 0) return '0 Bytes'
    const k = 1024
    const sizes = ['Bytes', 'KB', 'MB', 'GB']
    const i = Math.floor(Math.log(bytes) / Math.log(k))
    return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + ' ' + sizes[i]
  }

  // File type icon helper
  const getFileIcon = (type: string) => {
    if (type.includes('pdf')) return <FileText className="h-4 w-4 text-red-500" />
    if (type.includes('image')) return <Camera className="h-4 w-4 text-blue-500" />
    if (type.includes('word') || type.includes('document')) return <FileText className="h-4 w-4 text-blue-600" />
    if (type.includes('excel') || type.includes('spreadsheet')) return <FileText className="h-4 w-4 text-green-600" />
    return <File className="h-4 w-4 text-gray-500" />
  }

  // Dropzone configuration
  const { getRootProps, getInputProps, isDragActive } = useDropzone({
    accept: {
      'application/pdf': ['.pdf'],
      'application/msword': ['.doc'],
      'application/vnd.openxmlformats-officedocument.wordprocessingml.document': ['.docx'],
      'application/vnd.ms-excel': ['.xls'],
      'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet': ['.xlsx'],
      'application/vnd.ms-powerpoint': ['.ppt'],
      'application/vnd.openxmlformats-officedocument.presentationml.presentation': ['.pptx'],
      'text/plain': ['.txt'],
      'text/csv': ['.csv'],
      'image/*': ['.png', '.jpg', '.jpeg', '.gif', '.bmp', '.webp'],
      'audio/*': ['.mp3', '.wav', '.ogg'],
      'video/*': ['.mp4', '.avi', '.mov', '.wmv'],
      'application/zip': ['.zip'],
      'application/x-rar-compressed': ['.rar']
    },
    maxSize: 10 * 1024 * 1024, // 10MB max
    onDrop: (acceptedFiles) => {
      const newAttachments = acceptedFiles.map(file => ({
        id: Math.random().toString(36).substr(2, 9),
        file,
        name: file.name,
        size: formatFileSize(file.size),
        type: file.type,
        preview: file.type.startsWith('image/') ? URL.createObjectURL(file) : undefined
      }))
      setAttachments(prev => [...prev, ...newAttachments])
      setShowAttachmentDropdown(false)
    },
    onDropRejected: (rejectedFiles) => {
      rejectedFiles.forEach(rejection => {
        console.warn(`File ${rejection.file.name} was rejected:`, rejection.errors)
      })
    }
  })

  const handleEditorChange = (htmlContent: string, plainText: string) => {
    setEditorContent(htmlContent)
    setPlainTextContent(plainText)
  }

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault()
    onSubmit?.({
      html: editorContent,
      plainText: plainTextContent,
      attachments
    })
    // Reset editor state
    setEditorContent("")
    setPlainTextContent("")
    setAttachments([])
    setEditorKey(prev => prev + 1) // Force re-render to clear editor
  }

  const removeAttachment = (id: string) => {
    setAttachments(prev => {
      const updated = prev.filter(att => att.id !== id)
      // Cleanup preview URLs
      const removed = prev.find(att => att.id === id)
      if (removed?.preview) {
        URL.revokeObjectURL(removed.preview)
      }
      return updated
    })
  }

  const handleFileInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files || [])
    const newAttachments = files.map(file => ({
      id: Math.random().toString(36).substr(2, 9),
      file,
      name: file.name,
      size: formatFileSize(file.size),
      type: file.type,
      preview: file.type.startsWith('image/') ? URL.createObjectURL(file) : undefined
    }))
    setAttachments(prev => [...prev, ...newAttachments])
    setShowAttachmentDropdown(false)
    // Reset input
    if (fileInputRef.current) {
      fileInputRef.current.value = ''
    }
  }

  return (
    <div className={`w-full flex flex-col ${className}`}>
      <div className="w-full flex flex-col">
        <form onSubmit={handleSubmit} className="border-t bg-white p-4 shadow-sm">
          <div className="space-y-3">
            {/* Attachments Display */}

            {/* Rich Text Editor */}
            <div className="space-y-0">
              <RichTextEditor
                key={editorKey}
                placeholder={placeholder}
                minHeight={minHeight}
                maxHeight={maxHeight}
                onChange={handleEditorChange}
              />
              {attachments.length > 0 && (
                <div className="space-y-2 bg-white border-t-0 border-gray-200 border p-2 ">
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 max-h-32 overflow-y-auto">
                    {attachments.map((attachment) => (
                      <div
                        key={attachment.id}
                        className="flex items-center gap-2 p-2 bg-gray-50 rounded-md border"
                      >
                        {attachment.preview ? (
                          <img
                            src={attachment.preview}
                            alt={attachment.name}
                            className="w-8 h-8 object-cover rounded"
                          />
                        ) : (
                          getFileIcon(attachment.type)
                        )}
                        <div className="flex-1 min-w-0">
                          <p className="text-sm font-medium text-gray-900 truncate">
                            {attachment.name}
                          </p>
                          <p className="text-xs text-gray-500">{attachment.size}</p>
                        </div>
                        <Button
                          type="button"
                          variant="ghost"
                          size="sm"
                          onClick={() => removeAttachment(attachment.id)}
                          className="text-red-500 hover:text-red-700 h-6 w-6 p-0"
                        >
                          <X className="h-3 w-3" />
                        </Button>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>

            {/* Toolbar - flex-wrap for responsiveness */}
            <div className="flex flex-wrap items-center gap-2 rounded-lg bg-gray-50 border border-gray-200 p-3">
              {/* Attachment Button */}
              <div className="relative">
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  onClick={() => setShowAttachmentDropdown(!showAttachmentDropdown)}
                  className={showAttachmentDropdown ? "bg-gray-200" : ""}
                  title="Ajouter une pièce jointe"
                >
                  <Paperclip className="h-4 w-4" />
                </Button>

                {showAttachmentDropdown && (
                  <div className="absolute bottom-full left-0 mb-2 w-80 bg-white border border-gray-200 rounded-lg shadow-lg z-50">
                    <div className="p-4">
                      {/* Drag and Drop Area */}
                      <div
                        {...getRootProps()}
                        className={`border-2 border-dashed rounded-lg p-6 text-center cursor-pointer transition-colors ${isDragActive
                          ? "border-blue-500 bg-blue-50"
                          : "border-gray-300 hover:border-gray-400 hover:bg-gray-50"
                        }`}
                      >
                        <input {...getInputProps()} />
                        <Upload className="h-8 w-8 text-gray-400 mx-auto mb-2" />
                        <p className="text-sm text-gray-600 mb-1">
                          {isDragActive
                            ? "Déposer les fichiers ici..."
                            : "Glissez et déposez des fichiers, ou cliquez pour sélectionner"}
                        </p>
                        <p className="text-xs text-gray-500">
                          PDF, DOC, XLS, PPT, Images, Audio, Vidéo (Max 10 MB)
                        </p>
                      </div>

                      {/* Or separator */}
                      <div className="flex items-center my-3">
                        <div className="flex-1 border-t border-gray-300"></div>
                        <span className="px-3 text-xs text-gray-500 bg-white">ou</span>
                        <div className="flex-1 border-t border-gray-300"></div>
                      </div>

                      {/* Browse Button */}
                      <Button
                        type="button"
                        variant="outline"
                        className="w-full"
                        onClick={() => fileInputRef.current?.click()}
                      >
                        <File className="h-4 w-4 mr-2" />
                        Parcourir
                      </Button>

                      {/* Hidden file input */}
                      <input
                        ref={fileInputRef}
                        type="file"
                        multiple
                        className="hidden"
                        accept=".pdf,.doc,.docx,.xls,.xlsx,.ppt,.pptx,.txt,.csv,.png,.jpg,.jpeg,.gif,.bmp,.webp,.mp3,.wav,.ogg,.mp4,.avi,.mov,.wmv,.zip,.rar"
                        onChange={handleFileInputChange}
                      />
                    </div>
                  </div>
                )}
              </div>

              {/* Send Button - Always Visible */}
              <Button
                type="submit"
                className="ml-auto bg-blue-600 hover:bg-blue-700 text-white"
                disabled={loading || !plainTextContent.trim()}
                title="Envoyer (Cmd+Enter)"
              >
                {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : <Send className="h-4 w-4" />}
                Envoyer
              </Button>
            </div>
          </div>
        </form>

        {/* Backdrop to close dropdown */}
        {showAttachmentDropdown && (
          <div
            className="fixed inset-0 z-40"
            onClick={() => setShowAttachmentDropdown(false)}
          />
        )}
      </div>
    </div>
  )
}