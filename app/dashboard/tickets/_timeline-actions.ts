"use server"

import { createServerSupabaseClient } from "@/lib/supabase-server"

// import { createClient } from "@/lib/supabase-server"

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
    const supabase = await createServerSupabaseClient()
    
    // Get all timeline events from multiple sources in parallel
    const [logsResult, messagesResult, ticketResult] = await Promise.all([
      // 1. Get ticket events from logs with user data
      supabase
        .from('logs')
        .select(`
          id,
          action,
          created_at,
          description,
          metadata,
          user_email,
          user_id,
          old_values,
          new_values,
          changes,
          profiles:user_id (
            full_name,
            email,
            avatar_url
          )
        `)
        .or(`entity_id.eq.${ticketId},metadata->>ticket_id.eq.${ticketId}`)
        .order('created_at', { ascending: true }),
      
      // 2. Get ticket messages
      supabase
        .from('ticket_messages')
        .select(`
          id,
          content,
          created_at,
          sender_id,
          message_type,
          attachments,
          profiles!sender_id (
            full_name,
            email,
            avatar_url
          )
        `)
        .eq('ticket_id', ticketId)
        .order('created_at', { ascending: true }),
      
      // 3. Get ticket basic info for creation event
      supabase
        .from('tickets')
        .select(`
          id,
          title,
          created_at,
          created_by,
          profiles!created_by (
            full_name,
            email,
            avatar_url
          )
        `)
        .eq('id', ticketId)
        .single()
    ])

    if (logsResult.error && logsResult.error.code !== 'PGRST116') {
      console.error('Error fetching logs:', logsResult.error)
    }
    
    if (messagesResult.error && messagesResult.error.code !== 'PGRST116') {
      console.error('Error fetching messages:', messagesResult.error)
    }

    // Combine all events into a unified timeline
    const allEvents: TimelineEvent[] = []

    // Add ticket creation event (if not already in logs)
    if (ticketResult.data) {
      const ticket = ticketResult.data
      const hasCreationLog = logsResult.data?.some(log => log.action === 'ticket_created')
      
      if (!hasCreationLog) {
        allEvents.push({
          event_id: `creation-${ticket.id}`,
          event_type: 'ticket_created',
          event_timestamp: ticket.created_at,
          event_category: 'creation',
          event_description: `Ticket created: "${ticket.title}"`,
          event_data: ticket.title,
          user_name: (ticket.profiles as any)?.full_name || 'Unknown User',
          user_email: (ticket.profiles as any)?.email || '',
          user_avatar: (ticket.profiles as any)?.avatar_url,
          metadata: { ticket_title: ticket.title }
        })
      }
    }

    // First, collect all participant IDs that need profile data
    const participantIds = new Set<string>()
    if (logsResult.data) {
      logsResult.data.forEach(log => {
        if ((log.action === 'participant_added' || log.action === 'participant_removed') && 
            log.metadata?.participant_type === 'user' && 
            log.metadata?.participant_value) {
          participantIds.add(log.metadata.participant_value)
        }
      })
    }

    // Fetch participant profile data in bulk
    let participantProfiles: any = {}
    if (participantIds.size > 0) {
      const participantResult = await supabase
        .from('profiles')
        .select('id, full_name, email, avatar_url')
        .in('id', Array.from(participantIds))
      
      if (participantResult.data) {
        participantResult.data.forEach(profile => {
          participantProfiles[profile.id] = profile
        })
      }
    }

    // Add events from logs
    if (logsResult.data) {
      logsResult.data.forEach(log => {
        // Get user information (prioritize profile data over email)
        const userProfile = (log.profiles as any)
        const userName = userProfile?.full_name || log.user_email || 'System'
        const userAvatar = userProfile?.avatar_url

        // Enhanced event data for participant events
        let enhancedEventData = getEventData(log)
        let enhancedDescription = log.description || getDescriptionFromLog(log)
        
        // For participant events, enhance with actual user profile data
        if ((log.action === 'participant_added' || log.action === 'participant_removed') && 
            log.metadata?.participant_type === 'user' && 
            log.metadata?.participant_value) {
          const participantProfile = participantProfiles[log.metadata.participant_value]
          if (participantProfile) {
            enhancedEventData = `${participantProfile.full_name} (${participantProfile.email})`
            enhancedDescription = `${log.action === 'participant_added' ? 'Participant added' : 'Participant removed'}: ${participantProfile.full_name}`
          }
        }
        
        allEvents.push({
          event_id: log.id,
          event_type: log.action,
          event_timestamp: log.created_at,
          event_category: getEventCategory(log.action),
          event_description: enhancedDescription,
          event_data: enhancedEventData,
          user_name: userName,
          user_email: userProfile?.email || log.user_email || '',
          user_avatar: userAvatar,
          metadata: { 
            ...log.metadata, 
            changes: log.changes,
            status_change: log.changes?.status?.new, // For status-based coloring
            participant_profile: (log.action === 'participant_added' || log.action === 'participant_removed') && 
                                log.metadata?.participant_type === 'user' && 
                                log.metadata?.participant_value ? 
                                participantProfiles[log.metadata.participant_value] : null
          }
        })
      })
    }

    // Add message events
    if (messagesResult.data) {
      messagesResult.data.forEach(message => {
        allEvents.push({
          event_id: `message-${message.id}`,
          event_type: 'message_sent',
          event_timestamp: message.created_at,
          event_category: 'message',
          event_description: 'Message sent',
          event_data: message.content.length > 100 
            ? `"${message.content.substring(0, 100)}..."` 
            : `"${message.content}"`,
          user_name: (message.profiles as any)?.full_name || 'Unknown User',
          user_email: (message.profiles as any)?.email || '',
          user_avatar: (message.profiles as any)?.avatar_url,
          metadata: { 
            message_type: message.message_type,
            has_attachments: message.attachments && Array.isArray(message.attachments) && message.attachments.length > 0
          }
        })
      })
    }

    // Sort all events by timestamp
    allEvents.sort((a, b) => new Date(a.event_timestamp).getTime() - new Date(b.event_timestamp).getTime())

    console.log('📊 Final timeline events:', allEvents.length)
    console.log('🔍 Events:', allEvents.map(e => `${e.event_type} - ${e.event_timestamp}`))

    return { 
      success: true, 
      timeline: allEvents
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

function getEventCategory(action: string): string {
  switch (action) {
    case 'ticket_created': return 'creation'
    case 'ticket_updated': 
    case 'status_changed': return 'status_change'
    case 'message_sent':
    case 'comment_created': return 'message'
    case 'attachment_added': return 'attachment'
    case 'ticket_resolved': return 'resolution'
    case 'ticket_reopened':
    case 'ticket_cancelled': return 'reopening'
    case 'participant_added':
    case 'participant_removed': return 'participants'
    default: return 'other'
  }
}

function getEventData(log: any): string {
  // For status changes, show the new status
  if (log.changes?.status?.new) {
    return log.changes.status.new
  }
  if (log.new_values?.status) {
    return log.new_values.status
  }
  
  // For participant changes, show who was added/removed
  if (log.metadata?.participant_type && log.metadata?.participant_value) {
    return `${log.metadata.participant_type}: ${log.metadata.participant_value}`
  }
  
  // For content changes
  if (log.new_values?.content) {
    return log.new_values.content.length > 100 
      ? `"${log.new_values.content.substring(0, 100)}..."` 
      : `"${log.new_values.content}"`
  }
  
  return log.action
}

function getDescriptionFromLog(log: any): string {
  // Use existing description if available
  if (log.description) {
    return log.description
  }
  
  // Generate description based on log type
  switch (log.action) {
    case 'ticket_created':
      return `Ticket created: "${log.metadata?.title || 'New Ticket'}"`
    case 'status_changed':
      if (log.changes?.status) {
        return `Status changed from ${log.changes.status.old} to ${log.changes.status.new}`
      }
              return 'Status changed'
    case 'ticket_updated':
      const changedFields = log.changes ? Object.keys(log.changes) : []
      if (changedFields.length > 0) {
        return `Updated: ${changedFields.join(', ')}`
      }
      return 'Ticket updated'
    case 'participant_added':
      return `Participant added: ${log.metadata?.participant_type || 'unknown'}`
    case 'participant_removed':
      return `Participant removed: ${log.metadata?.participant_type || 'unknown'}`
    default:
      return log.action.replace(/_/g, ' ')
  }
}

export async function updateTicketStatus(
  ticketId: string, 
  newStatus: string, 
  reason?: string
) {
  try {
    const supabase = await createServerSupabaseClient()
    
    // Get current ticket data
    const { data: currentTicket, error: fetchError } = await supabase
      .from('tickets')
      .select('status, title, ticket_number')
      .eq('id', ticketId)
      .single()
    
    if (fetchError) {
      return { success: false, error: 'Failed to fetch current ticket' }
    }

    // Update the ticket status (without triggering audit logs for now)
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

    // The status change will be automatically logged by the existing trigger
    // No need for explicit logging function call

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