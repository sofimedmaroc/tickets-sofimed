import { createClient } from '@supabase/supabase-js'
import { cache } from 'react'
import 'server-only'
import type { Database } from '@/types/database'

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL!
const supabaseAnonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!

if (!supabaseUrl || !supabaseAnonKey) {
  throw new Error('Missing Supabase environment variables')
}

// Server-side Supabase client for data fetching
export const createServerSupabaseClient = () => {
  return createClient<Database>(supabaseUrl, supabaseAnonKey, {
    auth: {
      persistSession: false,
      autoRefreshToken: false,
    },
  })
}

// Cached data fetching functions
export const getUsers = cache(async () => {
  const supabase = createServerSupabaseClient()

  const { data: users, error } = await supabase
    .from('profiles')
    .select('*')
    .order('created_at', { ascending: false })

  if (error) {
    console.error('Error fetching users:', error)
    throw new Error('Failed to fetch users')
  }
  // console.log("users", users)
  return users || []
})

export const getDepartments = cache(async () => {
  const supabase = createServerSupabaseClient()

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
  const supabase = createServerSupabaseClient()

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
  const supabase = createServerSupabaseClient()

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
  const supabase = createServerSupabaseClient()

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
  const supabase = createServerSupabaseClient()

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
  const supabase = createServerSupabaseClient()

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