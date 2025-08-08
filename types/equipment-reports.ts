export interface EquipmentReport {
  id: string
  report_number: string
  report_date: string
  report_status: 'draft' | 'submitted' | 'approved' | 'rejected'
  
  // User Information
  user_id?: string
  user_name: string
  user_department: string
  user_role: string
  user_email: string
  user_subsidiary: string
  
  // Equipment Information
  assignment_id?: string
  equipment_name: string
  equipment_serial: string
  equipment_model: string
  assignment_date: string
  
  // Problem Details
  screen_problem?: string
  keyboard_problem?: string
  mouse_problem?: string
  loss_problem?: string
  theft_problem?: string
  motherboard_problem?: string
  other_problem?: string
  
  // Additional Information
  comments?: string
  report_current_date: string
  
  // File Information
  pdf_file_path?: string
  pdf_file_name?: string
  
  // Audit Fields
  created_by?: string
  created_at: string
  updated_at: string
  updated_by?: string
  
  // Joined data (optional)
  users?: {
    full_name: string
    email: string
  }
  stock_assignments?: {
    assignment_number: string
    model_name: string
  }
}

export interface EquipmentReportStatusHistory {
  id: string
  report_id: string
  status: 'draft' | 'submitted' | 'approved' | 'rejected'
  changed_by?: string
  changed_at: string
  notes?: string
}

export interface EquipmentReportAttachment {
  id: string
  report_id: string
  file_name: string
  file_path: string
  file_type?: string
  file_size?: number
  uploaded_by?: string
  uploaded_at: string
}

export interface CreateEquipmentReportData {
  user_id?: string
  user_name: string
  user_department: string
  user_role: string
  user_email: string
  user_subsidiary: string
  
  assignment_id?: string
  equipment_name: string
  equipment_serial: string
  equipment_model: string
  assignment_date: string
  
  screen_problem?: string
  keyboard_problem?: string
  mouse_problem?: string
  loss_problem?: string
  theft_problem?: string
  motherboard_problem?: string
  other_problem?: string
  
  comments?: string
  report_current_date: string
  
  pdf_file_path?: string
  pdf_file_name?: string
}

export interface UpdateEquipmentReportStatusData {
  status: 'draft' | 'submitted' | 'approved' | 'rejected'
  notes?: string
}

export interface EquipmentReportFilters {
  status?: 'draft' | 'submitted' | 'approved' | 'rejected'
  subsidiary?: string
  user_id?: string
  date_from?: string
  date_to?: string
  search?: string
}

export interface EquipmentReportStats {
  total_reports: number
  draft_reports: number
  submitted_reports: number
  approved_reports: number
  rejected_reports: number
  reports_this_month: number
  reports_this_week: number
}
