"use server"

import { createClient } from "@/lib/supabase-server"

export interface TimelineEvent {
  event_id: string
  event_type: string
  event_timestamp: string
  event_category: string
  event_description: string
  event_data: string
  user_name: string
  user_email: string
  user_avatar: string | null
  metadata: any
}

export async function getTicketTimeline(ticketId: string) {
  try {
    const supabase = await createClient()
    
    // Use the enhanced timeline query function
    const { data, error } = await supabase
      .rpc('get_ticket_timeline', { ticket_uuid: ticketId })
    
    if (error) {
      console.error('Error fetching timeline:', error)
      return { success: false, error: error.message, timeline: [] }
    }

    return { 
      success: true, 
      timeline: data as TimelineEvent[] || []
    }
  } catch (error) {
    console.error('Error in getTicketTimeline:', error)
    return { 
      success: false, 
      error: 'Failed to fetch timeline', 
      timeline: [] 
    }
  }
}

export async function updateTicketStatus(
  ticketId: string, 
  newStatus: string, 
  reason?: string
) {
  try {
    const supabase = await createClient()
    
    // Get current ticket data
    const { data: currentTicket, error: fetchError } = await supabase
      .from('tickets')
      .select('status, title, ticket_number')
      .eq('id', ticketId)
      .single()
    
    if (fetchError) {
      return { success: false, error: 'Failed to fetch current ticket' }
    }

    // Update the ticket status
    const { data, error } = await supabase
      .from('tickets')
      .update({ 
        status: newStatus,
        updated_at: new Date().toISOString()
      })
      .eq('id', ticketId)
      .select()
      .single()

    if (error) {
      console.error('Error updating ticket status:', error)
      return { success: false, error: error.message }
    }

    // Log the status change explicitly using our function
    const { error: logError } = await supabase
      .rpc('log_status_change', {
        p_ticket_id: ticketId,
        p_old_status: currentTicket.status,
        p_new_status: newStatus,
        p_user_id: '00000000-0000-0000-0000-000000000000', // TODO: Get actual user ID
        p_reason: reason || `Status changed to ${newStatus}`
      })

    if (logError) {
      console.error('Error logging status change:', logError)
      // Don't fail the whole operation if logging fails
    }

    return { success: true, data }
  } catch (error) {
    console.error('Error in updateTicketStatus:', error)
    return { success: false, error: 'Failed to update ticket status' }
  }
}

export async function reopenTicket(ticketId: string, reason?: string) {
  return updateTicketStatus(ticketId, 'open', reason || 'Ticket reopened')
}

export async function markInProgress(ticketId: string, reason?: string) {
  return updateTicketStatus(ticketId, 'in_progress', reason || 'Ticket marked as in progress')
}

export async function resolveTicket(ticketId: string, reason?: string) {
  return updateTicketStatus(ticketId, 'resolved', reason || 'Ticket resolved')
}

export async function cancelTicket(ticketId: string, reason?: string) {
  return updateTicketStatus(ticketId, 'cancelled', reason || 'Ticket cancelled')
}

export async function closeTicket(ticketId: string, reason?: string) {
  return updateTicketStatus(ticketId, 'closed', reason || 'Ticket closed')
}

export async function setPending(ticketId: string, reason?: string) {
  return updateTicketStatus(ticketId, 'pending', reason || 'Ticket marked as pending')
}