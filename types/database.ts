// Database type definitions for the internal ticket system

export interface Database {
  public: {
    Tables: {
      profiles: {
        Row: Profile
        Insert: ProfileInsert
        Update: ProfileUpdate
      }
      tickets: {
        Row: Ticket
        Insert: TicketInsert
        Update: TicketUpdate
      }
      ticket_comments: {
        Row: TicketComment
        Insert: TicketCommentInsert
        Update: TicketCommentUpdate
      }
      logs: {
        Row: Log
        Insert: LogInsert
        Update: LogUpdate
      }
      message_read_status: {
        Row: MessageReadStatus
        Insert: MessageReadStatusInsert
        Update: MessageReadStatusUpdate
      }
      departments: {
        Row: Department
        Insert: DepartmentInsert
        Update: DepartmentUpdate
      }
      subsidiaries: {
        Row: Subsidiary
        Insert: SubsidiaryInsert
        Update: SubsidiaryUpdate
      }
    }
    Views: {
      ticket_chat_list: {
        Row: TicketChatListItem
      }
      ticket_conversation: {
        Row: TicketConversationMessage
      }
      department_stats: {
        Row: DepartmentStats
      }
      subsidiary_stats: {
        Row: SubsidiaryStats
      }
    }
    Functions: {
      registration_validation_ready: {
        Args: Record<string, never>
        Returns: boolean
      }
    }
  }
}

// Profile types
export interface Profile {
  id: string
  email: string
  full_name: string
  avatar_url?: string
  employee_id?: string
  department: string
  subsidiary: string
  job_title?: string
  phone_number?: string
  role: 'user' | 'agent' | 'admin'
  is_active: boolean
  account_status: 'pending' | 'approved' | 'rejected'
  created_at: string
  updated_at: string
}

export interface ProfileInsert {
  id: string
  email: string
  full_name: string
  avatar_url?: string
  employee_id?: string
  department: string
  subsidiary: string
  job_title?: string
  phone_number?: string
  role?: 'user' | 'agent' | 'admin'
  is_active?: boolean
  account_status?: 'pending' | 'approved' | 'rejected'
}

export interface ProfileUpdate {
  email?: string
  full_name?: string
  avatar_url?: string
  employee_id?: string
  department?: string
  subsidiary?: string
  job_title?: string
  phone_number?: string
  role?: 'user' | 'agent' | 'admin'
  is_active?: boolean
  account_status?: 'pending' | 'approved' | 'rejected'
}

// Department types
export interface Department {
  id: string
  name: string
  created_at: string
  updated_at: string
}

export interface DepartmentInsert {
  name: string
}

export interface DepartmentUpdate {
  name?: string
}

// Subsidiary types
export interface Subsidiary {
  id: string
  name: string
  image?: string
  created_at: string
  updated_at: string
}

export interface SubsidiaryInsert {
  name: string
  image?: string
}

export interface SubsidiaryUpdate {
  name?: string
  image?: string
}

// Department stats view type
export interface DepartmentStats {
  id: string
  name: string
  user_count: number
  active_users: number
  created_at: string
  updated_at: string
}

// Subsidiary stats view type
export interface SubsidiaryStats {
  id: string
  name: string
  image?: string
  user_count: number
  active_users: number
  created_at: string
  updated_at: string
}

// Enhanced Ticket types with chat features
export interface Ticket {
  id: string
  ticket_number: string
  title: string
  description: string
  priority: 'low' | 'medium' | 'high' | 'urgent'
  status: 'open' | 'in_progress' | 'processing' | 'pending' | 'resolved' | 'closed' | 'cancelled'
  category: string
  subcategory?: string
  ticket_type: 'request' | 'incident' | 'problem' | 'change'
  created_by: string
  assigned_to?: string
  department: string
  subsidiary: string
  resolution?: string
  resolution_notes?: string
  due_date?: string
  resolved_at?: string
  closed_at?: string
  tags?: string[]
  attachments?: FileAttachment[]
  custom_fields?: Record<string, any>
  participants?: { type: string; value: string; is_creator?: boolean }[]
  
  // Chat-specific fields
  last_message_at?: string
  last_message_by?: string
  unread_count: number
  
  created_at: string
  updated_at: string
}

export interface TicketInsert {
  title: string
  description: string
  priority?: 'low' | 'medium' | 'high' | 'urgent'
  status?: 'open' | 'in_progress' | 'processing' | 'pending' | 'resolved' | 'closed' | 'cancelled'
  category: string
  subcategory?: string
  ticket_type?: 'request' | 'incident' | 'problem' | 'change'
  created_by: string
  assigned_to?: string
  department: string
  subsidiary: string
  resolution?: string
  resolution_notes?: string
  due_date?: string
  tags?: string[]
  attachments?: FileAttachment[]
  custom_fields?: Record<string, any>
}

export interface TicketUpdate {
  title?: string
  description?: string
  priority?: 'low' | 'medium' | 'high' | 'urgent'
  status?: 'open' | 'in_progress' | 'processing' | 'pending' | 'resolved' | 'closed' | 'cancelled'
  category?: string
  subcategory?: string
  ticket_type?: 'request' | 'incident' | 'problem' | 'change'
  assigned_to?: string
  resolution?: string
  resolution_notes?: string
  due_date?: string
  resolved_at?: string
  closed_at?: string
  tags?: string[]
  attachments?: FileAttachment[]
  custom_fields?: Record<string, any>
  last_message_at?: string
  last_message_by?: string
  unread_count?: number
}

// Ticket Comment types
export interface TicketComment {
  id: string
  ticket_id: string
  user_id: string
  content: string
  is_internal: boolean
  attachments?: FileAttachment[]
  created_at: string
  updated_at: string
}

export interface TicketCommentInsert {
  ticket_id: string
  user_id: string
  content: string
  is_internal?: boolean
  attachments?: FileAttachment[]
}

export interface TicketCommentUpdate {
  content?: string
  is_internal?: boolean
  attachments?: FileAttachment[]
}

// Message Read Status types
export interface MessageReadStatus {
  id: string
  comment_id: string
  user_id: string
  read_at: string
}

export interface MessageReadStatusInsert {
  comment_id: string
  user_id: string
}

export interface MessageReadStatusUpdate {
  read_at?: string
}

// Log types
export interface Log {
  id: string
  action: string
  entity_type: string
  entity_id?: string
  user_id?: string
  user_email?: string
  user_role?: string
  old_values?: Record<string, any>
  new_values?: Record<string, any>
  changes?: Record<string, any>
  description?: string
  metadata?: Record<string, any>
  log_level: 'debug' | 'info' | 'warning' | 'error' | 'critical'
  category: string
  created_at: string
}

export interface LogInsert {
  action: string
  entity_type: string
  entity_id?: string
  user_id?: string
  user_email?: string
  user_role?: string
  old_values?: Record<string, any>
  new_values?: Record<string, any>
  changes?: Record<string, any>
  description?: string
  metadata?: Record<string, any>
  log_level?: 'debug' | 'info' | 'warning' | 'error' | 'critical'
  category: string
}

export interface LogUpdate {
  // Logs are typically immutable, but including for completeness
  description?: string
  metadata?: Record<string, any>
}

// Chat-specific view types
export interface TicketChatListItem {
  id: string
  ticket_number: string
  title: string
  status: string
  priority: string
  department: string
  subsidiary: string
  created_by: string
  assigned_to?: string
  last_message_at?: string
  last_message_by?: string
  unread_count: number
  created_at: string
  updated_at: string
  
  // Creator profile info
  creator_name: string
  creator_email: string
  creator_avatar?: string
  
  // Last message sender info
  last_sender_name?: string
  last_sender_email?: string
  last_sender_avatar?: string
  
  // Last message preview
  last_message_preview?: string
}

export interface TicketConversationMessage {
  message_id: string
  ticket_id: string
  content: string
  attachments?: FileAttachment[]
  is_internal: boolean
  message_created_at: string
  message_updated_at: string
  
  // Sender information
  sender_id: string
  sender_name: string
  sender_email: string
  sender_avatar?: string
  sender_role: string
  
  // Ticket information
  ticket_number: string
  ticket_title: string
  ticket_status: string
  ticket_priority: string
  department: string
  subsidiary: string
}

// Additional utility types
export interface FileAttachment {
  id: string
  name: string
  size: number
  type: string
  url: string
  uploaded_at: string
}

// Enum types for better type safety
export const TicketPriority = {
  LOW: 'low',
  MEDIUM: 'medium',
  HIGH: 'high',
  URGENT: 'urgent',
} as const

export const TicketStatus = {
  OPEN: 'open',
  IN_PROGRESS: 'in_progress',
  PROCESSING: 'processing',
  PENDING: 'pending',
  RESOLVED: 'resolved',
  CLOSED: 'closed',
  CANCELLED: 'cancelled',
} as const

export const TicketType = {
  REQUEST: 'request',
  INCIDENT: 'incident',
  PROBLEM: 'problem',
  CHANGE: 'change',
} as const

export const UserRole = {
  USER: 'user',
  AGENT: 'agent',
  ADMIN: 'admin',
} as const

export const LogLevel = {
  DEBUG: 'debug',
  INFO: 'info',
  WARNING: 'warning',
  ERROR: 'error',
  CRITICAL: 'critical',
} as const

// Helper types for API responses and chat interface
export interface TicketWithRelations extends Ticket {
  created_by_profile?: Profile
  assigned_to_profile?: Profile
  comments?: TicketConversationMessage[]
  activity_logs?: Log[]
}

export interface ChatConversation {
  ticket: TicketWithRelations
  messages: TicketConversationMessage[]
  unread_count: number
}

export interface DashboardStats {
  total_tickets: number
  open_tickets: number
  in_progress_tickets: number
  resolved_tickets: number
  urgent_tickets: number
  tickets_by_department: Record<string, number>
  tickets_by_priority: Record<string, number>
  recent_activity: Log[]
} 