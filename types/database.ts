// Database type definitions for the internal ticket system

export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[]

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
      stock_categories: {
        Row: StockCategory
        Insert: StockCategoryInsert
        Update: StockCategoryUpdate
      }
      stock_models: {
        Row: StockModel
        Insert: StockModelInsert
        Update: StockModelUpdate
      }
      stock_equipments: {
        Row: StockEquipment
        Insert: StockEquipmentInsert
        Update: StockEquipmentUpdate
      }
      stock_assignments: {
        Row: StockAssignment
        Insert: StockAssignmentInsert
        Update: StockAssignmentUpdate
      }
      stock_assignment_documents: {
        Row: StockAssignmentDocument
        Insert: StockAssignmentDocumentInsert
        Update: StockAssignmentDocumentUpdate
      }
      stock_movements: {
        Row: StockMovement
        Insert: StockMovementInsert
        Update: never
      }
      stock_logs: {
        Row: StockLog
        Insert: StockLogInsert
        Update: never
      }
      stock_migration_map: {
        Row: StockMigrationMap
        Insert: StockMigrationMapInsert
        Update: StockMigrationMapUpdate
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
      create_stock_equipment: {
        Args: {
          p_model_id: string
          p_equipment_number?: string | null
          p_serial_number?: string | null
          p_imei_1?: string | null
          p_imei_2?: string | null
          p_ip_address?: string | null
          p_asset_condition?: string | null
          p_operational_status?: string
          p_presence_confirmed?: boolean | null
          p_serial_verified?: boolean
          p_subsidiary_id?: string | null
          p_location?: string | null
          p_acquisition_date?: string | null
          p_comment?: string | null
          p_actor_id?: string | null
        }
        Returns: string
      }
      assign_stock_equipment: {
        Args: {
          p_equipment_id: string
          p_collaborator_id: string
          p_subsidiary_id: string
          p_location?: string | null
          p_comment?: string | null
          p_assigned_at?: string
          p_actor_id?: string | null
        }
        Returns: string
      }
      update_stock_equipment: {
        Args: {
          p_equipment_id: string
          p_equipment_number?: string | null
          p_serial_number?: string | null
          p_imei_1?: string | null
          p_imei_2?: string | null
          p_ip_address?: string | null
          p_asset_condition?: string | null
          p_operational_status?: string | null
          p_presence_confirmed?: boolean | null
          p_serial_verified?: boolean | null
          p_subsidiary_id?: string | null
          p_location?: string | null
          p_acquisition_date?: string | null
          p_comment?: string | null
          p_actor_id?: string | null
        }
        Returns: string
      }
      return_stock_equipment: {
        Args: {
          p_assignment_id: string
          p_return_condition: string
          p_new_status: string
          p_location?: string | null
          p_comment?: string | null
          p_returned_at?: string
          p_actor_id?: string | null
        }
        Returns: string
      }
      reassign_stock_equipment: {
        Args: {
          p_assignment_id: string
          p_new_collaborator_id: string
          p_new_subsidiary_id: string
          p_location?: string | null
          p_comment?: string | null
          p_reassigned_at?: string
          p_actor_id?: string | null
        }
        Returns: string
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
  role: 'user' | 'agent' | 'admin' | 'manager'
  is_active: boolean
  archived_at?: string | null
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
  role?: 'user' | 'agent' | 'admin' | 'manager'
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
  role?: 'user' | 'agent' | 'admin' | 'manager'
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

export interface StockCategory {
  id: string
  name: string
  description: string | null
  icon: string | null
  is_active: boolean
  created_at: string
  updated_at: string
}

export type StockCategoryInsert = Omit<StockCategory, "id" | "created_at" | "updated_at"> & {
  id?: string
  is_active?: boolean
  created_at?: string
  updated_at?: string
}

export type StockCategoryUpdate = Partial<StockCategoryInsert>

export interface StockModel {
  id: string
  model_number: string
  old_id: number | null
  old_user_id: number | null
  name: string
  description: string | null
  characteristics: string | null
  category_id: string
  brand: string
  model: string
  specifications: Record<string, unknown> | null
  purchase_price: number | null
  sell_price: number | null
  is_active: boolean
  notes: string | null
  created_at: string
  updated_at: string
}

export type StockModelInsert = Omit<StockModel, "id" | "model_number" | "created_at" | "updated_at"> & {
  id?: string
  model_number?: string
  old_id?: number | null
  old_user_id?: number | null
  is_active?: boolean
  created_at?: string
  updated_at?: string
}

export type StockModelUpdate = Partial<StockModelInsert>

export interface StockEquipment {
  id: string
  model_id: string
  equipment_number: string | null
  serial_number: string | null
  imei_1: string | null
  imei_2: string | null
  ip_address: string | null
  asset_condition: StockAssetCondition | null
  operational_status: StockOperationalStatus
  presence_confirmed: boolean | null
  serial_verified: boolean
  reconciliation_status: StockReconciliationStatus
  subsidiary_id: string | null
  location: string | null
  acquisition_date: string | null
  deactivated_at: string | null
  legacy_model_id: string | null
  legacy_assignment_id: string | null
  legacy_old_id: number | null
  legacy_data: Record<string, unknown>
  created_by: string | null
  updated_by: string | null
  created_at: string
  updated_at: string
}

export type StockEquipmentInsert = Omit<StockEquipment, "id" | "created_at" | "updated_at"> & {
  id?: string
  created_at?: string
  updated_at?: string
}

export type StockEquipmentUpdate = Partial<StockEquipmentInsert>
export type StockAssetCondition = "new" | "excellent" | "good" | "fair" | "poor" | "broken"
export type StockOperationalStatus =
  | "unconfirmed"
  | "available"
  | "assigned"
  | "maintenance"
  | "out_of_service"
  | "retired"
  | "lost"
export type StockReconciliationStatus = "unresolved" | "candidate" | "confirmed" | "rejected"

export interface StockAssignment {
  id: string
  assignment_number: string
  stock_model_id: string | null
  user_id: string
  serial_number: string | null
  imei_1: string | null
  imei_2: string | null
  ip_address: string | null
  condition: StockAssetCondition | string
  status: string
  assigned_date: string
  returned_date: string | null
  notes: string | null
  department: string | null
  subsidiary: string | null
  created_at: string
  updated_at: string
  archived_date: string | null
  archived_by: string | null
  last_user_id: string | null
  archive_reason: string | null
  equipment_id: string | null
  assigned_at: string | null
  assigned_by: string | null
  ended_at: string | null
  ended_by: string | null
  end_reason: string | null
  return_condition: string | null
  return_comment: string | null
  legacy_migration_status: string | null
  deleted_at: string | null
  deleted_by: string | null
}

export type StockAssignmentInsert = Omit<
  StockAssignment,
  "id" | "assignment_number" | "created_at" | "updated_at" | "deleted_at" | "deleted_by"
> & {
  id?: string
  assignment_number?: string
  created_at?: string
  updated_at?: string
  deleted_at?: string | null
  deleted_by?: string | null
}

export type StockAssignmentUpdate = Partial<StockAssignmentInsert>

export interface StockAssignmentDocument {
  id: string
  assignment_id: string
  document_reference: string
  status: "pending_signature" | "signed"
  generation_status: "pending" | "generating" | "ready" | "failed"
  document_snapshot: Json
  generated_file_path: string | null
  signed_file_path: string | null
  generated_at: string | null
  generated_by: string | null
  signed_at: string | null
  signed_by: string | null
  generation_started_at: string | null
  generation_error: string | null
  created_at: string
  updated_at: string
}

export type StockAssignmentDocumentInsert = Partial<StockAssignmentDocument> & Pick<
  StockAssignmentDocument,
  "assignment_id" | "document_reference" | "document_snapshot"
>

export type StockAssignmentDocumentUpdate = Partial<StockAssignmentDocumentInsert>

export interface StockMovement {
  id: string
  equipment_id: string
  assignment_id: string | null
  movement_type: string
  occurred_at: string
  actor_id: string
  collaborator_id: string | null
  from_subsidiary_id: string | null
  to_subsidiary_id: string | null
  from_location: string | null
  to_location: string | null
  old_status: string | null
  new_status: string | null
  comment: string | null
  legacy_log_id: string | null
  metadata: Record<string, unknown>
  created_at: string
}

export type StockMovementInsert = Omit<StockMovement, "id" | "created_at"> & {
  id?: string
  created_at?: string
}

export interface StockLog {
  id: string
  legacy_log_id: string | null
  entity_type: string
  entity_id: string | null
  action: string
  actor_id: string
  old_values: Record<string, unknown> | null
  new_values: Record<string, unknown> | null
  changes: Record<string, unknown> | null
  description: string | null
  metadata: Record<string, unknown>
  created_at: string
}

export type StockLogInsert = Omit<StockLog, "id" | "created_at"> & {
  id?: string
  created_at?: string
}

export interface StockMigrationMap {
  id: string
  source_table: string
  source_id: string
  target_table: string
  target_id: string
  match_type: string
  confidence: "high" | "manual" | "ambiguous" | "unresolved"
  resolution_status: "pending" | "approved" | "rejected"
  evidence: Record<string, unknown>
  reviewed_by: string | null
  reviewed_at: string | null
  created_at: string
}

export type StockMigrationMapInsert = Omit<StockMigrationMap, "id" | "created_at"> & {
  id?: string
  created_at?: string
}

export type StockMigrationMapUpdate = Partial<StockMigrationMapInsert>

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