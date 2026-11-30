import { cache } from 'react'
import 'server-only'
import type { Database } from '@/types/database'
import { createClient } from '@/utils/supabase/server'

// Server-side Supabase client for data fetching (with auth context)
const createServerSupabaseClient = async () => {
  return await createClient()
}

// Cached data fetching functions
export const getUsers = cache(async () => {
  const supabase = await createServerSupabaseClient()

  const { data: users, error } = await supabase
    .from('profiles')
    .select('*')
    .order('created_at', { ascending: false })
  
  console.log("users", users)
  if (error) {
    console.error('Error fetching users:', error)
    throw new Error('Failed to fetch users')
  }
  // console.log("users", users)
  return users || []
})

export const getDepartments = cache(async () => {
  const supabase = await createServerSupabaseClient()

  const { data: departments, error } = await supabase
    .from('departments')
    .select('*')
    .order('name', { ascending: true })

  if (error) {
    console.error('Error fetching departments:', error)
    throw new Error('Failed to fetch departments')
  }

  return departments || []
})

export const getSubsidiaries = cache(async () => {
  const supabase = await createServerSupabaseClient()

  const { data: subsidiaries, error } = await supabase
    .from('subsidiaries')
    .select('*')
    .order('name', { ascending: true })

  if (error) {
    console.error('Error fetching subsidiaries:', error)
    throw new Error('Failed to fetch subsidiaries')
  }

  return subsidiaries || []
})

export const getTickets = cache(async () => {
  const supabase = await createServerSupabaseClient()

  const { data: tickets, error } = await supabase
    .from('tickets')
    .select(`
      *,
      assignee:assignee_id(full_name, email),
      creator:created_by(full_name, email)
    `)
    .order('created_at', { ascending: false })

  if (error) {
    console.error('Error fetching tickets:', error)
    throw new Error('Failed to fetch tickets')
  }

  return tickets || []
})

// Dashboard stats
export const getDashboardStats = cache(async () => {
  const supabase = await createServerSupabaseClient()

  // Parallel fetch for better performance
  const [usersResult, ticketsResult, departmentsResult, subsidiariesResult] = await Promise.allSettled([
    supabase.from('profiles').select('id, is_active', { count: 'exact' }),
    supabase.from('tickets').select('id, status, priority', { count: 'exact' }),
    supabase.from('departments').select('id', { count: 'exact' }),
    supabase.from('subsidiaries').select('id', { count: 'exact' })
  ])

  const stats = {
    users: {
      total: 0,
      active: 0,
    },
    tickets: {
      total: 0,
      open: 0,
      closed: 0,
      high_priority: 0,
    },
    departments: {
      total: 0,
    },
    subsidiaries: {
      total: 0,
    }
  }

  // Process users stats
  if (usersResult.status === 'fulfilled' && usersResult.value.data) {
    stats.users.total = usersResult.value.count || 0
    stats.users.active = usersResult.value.data.filter(u => u.is_active).length
  }

  // Process tickets stats
  if (ticketsResult.status === 'fulfilled' && ticketsResult.value.data) {
    stats.tickets.total = ticketsResult.value.count || 0
    stats.tickets.open = ticketsResult.value.data.filter(t => t.status === 'open').length
    stats.tickets.closed = ticketsResult.value.data.filter(t => t.status === 'closed').length
    stats.tickets.high_priority = ticketsResult.value.data.filter(t => t.priority === 'high').length
  }

  // Process departments stats
  if (departmentsResult.status === 'fulfilled') {
    stats.departments.total = departmentsResult.value.count || 0
  }

  // Process subsidiaries stats
  if (subsidiariesResult.status === 'fulfilled') {
    stats.subsidiaries.total = subsidiariesResult.value.count || 0
  }

  return stats
})

// Department stats with user counts
export const getDepartmentStats = cache(async () => {
  const supabase = await createServerSupabaseClient()

  const { data: departmentStats, error } = await supabase
    .from('department_stats')
    .select('*')
    .order('name', { ascending: true })

  if (error) {
    console.error('Error fetching department stats:', error)
    return []
  }

  return departmentStats || []
})

// Subsidiary stats with user counts
export const getSubsidiaryStats = cache(async () => {
  const supabase = await createServerSupabaseClient()

  const { data: subsidiaryStats, error } = await supabase
    .from('subsidiary_stats')
    .select('*')
    .order('name', { ascending: true })

  if (error) {
    console.error('Error fetching subsidiary stats:', error)
    return []
  }

  return subsidiaryStats || []
}) 

// Enhanced dashboard stats with equipment reports and logs
export const getEnhancedDashboardStats = cache(async () => {
  const supabase = await createServerSupabaseClient()

  // Parallel fetch for better performance
  const [
    usersResult, 
    ticketsResult, 
    departmentsResult, 
    subsidiariesResult,
    equipmentReportsResult,
    systemLogsResult,
    stockStatsResult
  ] = await Promise.allSettled([
    supabase.from('profiles').select('id, is_active, created_at', { count: 'exact' }),
    supabase.from('tickets').select('id, status, priority, created_at, resolved_at, closed_at', { count: 'exact' }),
    supabase.from('departments').select('id', { count: 'exact' }),
    supabase.from('subsidiaries').select('id', { count: 'exact' }),
    supabase.from('equipment_reports').select('id, report_status, report_date', { count: 'exact' }),
    supabase.from('system_logs').select('id, action, created_at', { count: 'exact' }),
    supabase.from('stock_model_stats').select('*')
  ])

  const stats = {
    users: {
      total: 0,
      active: 0,
      newThisMonth: 0,
    },
    tickets: {
      total: 0,
      open: 0,
      closed: 0,
      high_priority: 0,
      newThisWeek: 0,
      createdThisMonth: 0,
      resolvedThisMonth: 0,
      dailyCounts: [] as { day: string; count: number }[],
    },
    departments: {
      total: 0,
    },
    subsidiaries: {
      total: 0,
    },
    equipment: {
      total_reports: 0,
      pending_reports: 0,
      approved_reports: 0,
      rejected_reports: 0,
    },
    system: {
      total_logs: 0,
      logs_today: 0,
      logs_this_week: 0,
    },
    stock: {
      total_models: 0,
      total_assignments: 0,
      active_assignments: 0,
      total_value: 0,
    }
  }

  // Process users stats
  if (usersResult.status === 'fulfilled' && usersResult.value.data) {
    stats.users.total = usersResult.value.count || 0
    stats.users.active = usersResult.value.data.filter(u => u.is_active).length
    
    // New users this month
    const thisMonth = new Date()
    thisMonth.setDate(1)
    thisMonth.setHours(0, 0, 0, 0)
    stats.users.newThisMonth = usersResult.value.data.filter(u => 
      new Date(u.created_at) >= thisMonth
    ).length
  }

  // Process tickets stats
  if (ticketsResult.status === 'fulfilled' && ticketsResult.value.data) {
    const tickets = ticketsResult.value.data
    stats.tickets.total = ticketsResult.value.count || 0
    stats.tickets.open = tickets.filter(t => ['open', 'in_progress', 'processing', 'pending'].includes(t.status)).length
    stats.tickets.closed = tickets.filter(t => t.status === 'closed').length
    stats.tickets.high_priority = tickets.filter(t => t.priority === 'high').length
    
    // New tickets this week
    const thisWeek = new Date()
    thisWeek.setDate(thisWeek.getDate() - 7)
    stats.tickets.newThisWeek = tickets.filter(t =>
      new Date(t.created_at) >= thisWeek
    ).length

    const thisMonth = new Date()
    thisMonth.setDate(1)
    thisMonth.setHours(0, 0, 0, 0)
    stats.tickets.createdThisMonth = tickets.filter(ticket =>
      new Date(ticket.created_at) >= thisMonth
    ).length
    stats.tickets.resolvedThisMonth = tickets.filter(ticket => {
      if (
        ticket.status !== 'resolved' &&
        ticket.status !== 'closed'
      ) return false
      const resolvedAt = ticket.resolved_at || ticket.closed_at
      return Boolean(resolvedAt && new Date(resolvedAt) >= thisMonth)
    }).length

    const localDayKey = (date: Date) =>
      `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`
    const today = new Date()
    today.setHours(0, 0, 0, 0)
    const dayCounts = new Map<string, number>()
    for (let daysAgo = 6; daysAgo >= 0; daysAgo--) {
      const date = new Date(today)
      date.setDate(today.getDate() - daysAgo)
      dayCounts.set(localDayKey(date), 0)
    }
    for (const ticket of tickets) {
      const key = localDayKey(new Date(ticket.created_at))
      if (dayCounts.has(key)) dayCounts.set(key, (dayCounts.get(key) || 0) + 1)
    }
    stats.tickets.dailyCounts = Array.from(dayCounts, ([day, count]) => ({ day, count }))
  }

  // Process departments stats
  if (departmentsResult.status === 'fulfilled') {
    stats.departments.total = departmentsResult.value.count || 0
  }

  // Process subsidiaries stats
  if (subsidiariesResult.status === 'fulfilled') {
    stats.subsidiaries.total = subsidiariesResult.value.count || 0
  }

  // Process equipment reports stats
  if (equipmentReportsResult.status === 'fulfilled' && equipmentReportsResult.value.data) {
    stats.equipment.total_reports = equipmentReportsResult.value.count || 0
    stats.equipment.pending_reports = equipmentReportsResult.value.data.filter(r => r.report_status === 'submitted').length
    stats.equipment.approved_reports = equipmentReportsResult.value.data.filter(r => r.report_status === 'approved').length
    stats.equipment.rejected_reports = equipmentReportsResult.value.data.filter(r => r.report_status === 'rejected').length
  }

  // Process system logs stats
  if (systemLogsResult.status === 'fulfilled' && systemLogsResult.value.data) {
    stats.system.total_logs = systemLogsResult.value.count || 0
    
    // Logs today
    const today = new Date()
    today.setHours(0, 0, 0, 0)
    stats.system.logs_today = systemLogsResult.value.data.filter(l => 
      new Date(l.created_at) >= today
    ).length
    
    // Logs this week
    const thisWeek = new Date()
    thisWeek.setDate(thisWeek.getDate() - 7)
    stats.system.logs_this_week = systemLogsResult.value.data.filter(l => 
      new Date(l.created_at) >= thisWeek
    ).length
  }

  // Process stock stats
  if (stockStatsResult.status === 'fulfilled' && stockStatsResult.value.data) {
    stats.stock.total_models = stockStatsResult.value.data.length
    stats.stock.total_assignments = stockStatsResult.value.data.reduce((sum, model) => sum + (model.total_assignments || 0), 0)
    stats.stock.active_assignments = stockStatsResult.value.data.reduce((sum, model) => sum + (model.active_assignments || 0), 0)
    stats.stock.total_value = stockStatsResult.value.data.reduce((sum, model) => sum + (model.total_value || 0), 0)
  }

  return stats
})

// Get ticket status distribution for charts
export const getTicketStatusDistribution = cache(async () => {
  const supabase = await createServerSupabaseClient()

  const { data, error } = await supabase
    .from('tickets')
    .select('status, priority')

  if (error) {
    console.error('Error fetching ticket status distribution:', error)
    return []
  }

  const statusCounts = data?.reduce((acc, ticket) => {
    acc[ticket.status] = (acc[ticket.status] || 0) + 1
    return acc
  }, {} as Record<string, number>) || {}

  return Object.entries(statusCounts).map(([status, count]) => ({
    status,
    count
  }))
})

// Get equipment report status distribution
export const getEquipmentReportDistribution = cache(async () => {
  const supabase = await createServerSupabaseClient()

  const { data, error } = await supabase
    .from('equipment_reports')
    .select('report_status')

  if (error) {
    console.error('Error fetching equipment report distribution:', error)
    return []
  }

  const statusCounts = data?.reduce((acc, report) => {
    acc[report.report_status] = (acc[report.report_status] || 0) + 1
    return acc
  }, {} as Record<string, number>) || {}

  return Object.entries(statusCounts).map(([status, count]) => ({
    status,
    count
  }))
})

// Get recent system activity
export const getRecentSystemActivity = cache(async (limit = 10) => {
  const supabase = await createServerSupabaseClient()

  const { data, error } = await supabase
    .from('logs')
    .select(`
      id,
      action,
      description,
      created_at,
      user_id,
      profiles(full_name, email, avatar_url)
    `)
    .order('created_at', { ascending: false })
    .limit(limit)

  if (error) {
    console.error('Error fetching recent system activity:', error)
    return []
  }

  return data || []
})

// Get stock model distribution
export const getStockModelDistribution = cache(async () => {
  const supabase = await createServerSupabaseClient()

  const { data, error } = await supabase
    .from('stock_model_stats')
    .select('name, active_assignments, total_assignments, total_value')

  if (error) {
    console.error('Error fetching stock model distribution:', error)
    return []
  }

  return data || []
})

// Get monthly ticket trends
export const getMonthlyTicketTrends = cache(async () => {
  const supabase = await createServerSupabaseClient()

  const { data, error } = await supabase
    .from('tickets')
    .select('created_at, status')

  if (error) {
    console.error('Error fetching monthly ticket trends:', error)
    return []
  }

  // Group by month
  const monthlyData = data?.reduce((acc, ticket) => {
    const date = new Date(ticket.created_at)
    const monthKey = `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}`
    
    if (!acc[monthKey]) {
      acc[monthKey] = { month: monthKey, total: 0, open: 0, closed: 0 }
    }
    
    acc[monthKey].total++
    if (ticket.status === 'open') acc[monthKey].open++
    if (ticket.status === 'closed') acc[monthKey].closed++
    
    return acc
  }, {} as Record<string, { month: string; total: number; open: number; closed: number }>) || {}

  return Object.values(monthlyData).sort((a, b) => a.month.localeCompare(b.month))
}) 