// Shared types for ticket UI components

export interface Participant {
  id: string
  name: string
  initials: string
  role: string
  color: string
  canRemove?: boolean
}

export interface UserProfile {
  name: string
  email: string
  role: string
  department: string
  joinedDate: string
  ticketsCreated: number
}

export interface Attachment {
  id: string
  name: string
  size: string
  type: "pdf" | "image" | "document"
  url?: string
}

export interface TicketHeaderProps {
  title: string
  createdAt: string
  status: "open" | "closed" | "pending" | "resolved"
  priority: "low" | "medium" | "high" | "urgent"
  department: "support" | "sales" | "technical" | "billing"
  participants: Participant[]
  onRemoveParticipant?: (participantId: string) => void
}

export interface MessageItemProps {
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

export interface Message {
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
  contentHtml?: string
  attachments?: Attachment[]
}

export interface MessageListProps {
  messages: Message[]
  height?: string
  className?: string
}

export interface ReplyTarget {
  name: string
  email: string
  avatar?: string
  initials?: string
}

export interface TicketEditorProps {
  replyTo?: ReplyTarget
  placeholder?: string
  onSubmit?: (content: { html: string; plainText: string }) => void
  onCancel?: () => void
  onTagSomeone?: () => void
  minHeight?: number
  maxHeight?: number
  className?: string
}