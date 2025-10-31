"use server"

import { supabaseAdmin } from "@/lib/supabase-admin"
import { createClient } from "@/utils/supabase/server"
import { revalidatePath } from "next/cache"
import { v4 as uuidv4 } from 'uuid'

type ActionState = {
  error?: string
  success?: boolean
  ticket?: any
} | null

/**
 * Helper function to get current authenticated user ID
 */
export async function getCurrentUserId(): Promise<string | null> {
  try {
    const supabase = await createClient()
    const { data: { user }, error } = await supabase.auth.getUser()
    
    if (error || !user) {
      console.error('Error getting current user:', error)
      return null
    }
    
    return user.id
  } catch (error) {
    console.error('Exception getting current user:', error)
    return null
  }
}

/**
 * Get current user profile with role information
 */
export async function getCurrentUserProfile() {
  try {
    const currentUserId = await getCurrentUserId()
    if (!currentUserId) {
      return null
    }

    const { data: profile, error } = await supabaseAdmin
      .from('profiles')
      .select('id, full_name, email, role, department, subsidiary')
      .eq('id', currentUserId)
      .single()

    if (error) {
      console.error('Error getting current user profile:', error)
      return null
    }

    return profile
  } catch (error) {
    console.error('Exception getting current user profile:', error)
    return null
  }
}

/**
 * Helper function to enhance messages with ticket creation counts
 */
async function enhanceMessagesWithTicketCounts(messages: any[]): Promise<any[]> {
  try {
    // Get unique sender IDs
    const senderIds = [...new Set(messages.map(msg => msg.sender?.id).filter(Boolean))]
    
    if (senderIds.length === 0) return messages
    
    // Get ticket counts for all senders in one query
    const ticketCounts: Record<string, number> = {}
    
    for (const senderId of senderIds) {
      const { count } = await supabaseAdmin
        .from('tickets')
        .select('*', { count: 'exact', head: true })
        .eq('created_by', senderId)
      
      ticketCounts[senderId] = count || 0
    }
    
    // Enhance messages with ticket counts
    return messages.map(msg => ({
      ...msg,
      sender: msg.sender ? {
        ...msg.sender,
        tickets_created: ticketCounts[msg.sender.id] || 0
      } : msg.sender
    }))
  } catch (error) {
    console.error('Error enhancing messages with ticket counts:', error)
    return messages
  }
}

/**
 * Utility function to format file size
 */
function formatFileSize(bytes: number): string {
  if (bytes === 0) return '0 Bytes'
  const k = 1024
  const sizes = ['Bytes', 'KB', 'MB', 'GB']
  const i = Math.floor(Math.log(bytes) / Math.log(k))
  return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + ' ' + sizes[i]
}

/**
 * Helper function to upload ticket attachment files to Supabase storage
 */
async function uploadTicketAttachment(
  file: File,
  ticketId: string,
  supabase: any
): Promise<{ url: string; path: string } | null> {
  try {
    // Validate file size (max 10MB)
    const maxSize = 10 * 1024 * 1024 // 10MB
    if (file.size > maxSize) {
      throw new Error('File must be less than 10MB')
    }

    // Validate file name
    if (!file.name || file.name.trim() === '') {
      throw new Error('Invalid file name')
    }

    // Convert File to Buffer
    const arrayBuffer = await file.arrayBuffer()
    const buffer = Buffer.from(arrayBuffer)

    // Create file path with original extension
    const fileExtension = file.name.split('.').pop() || 'bin'
    const fileName = `${uuidv4()}.${fileExtension}`
    const filePath = `tickets/${ticketId}/${fileName}`

    // Upload file to Supabase storage
    const { data, error } = await supabase.storage
      .from('assets')
      .upload(filePath, buffer, {
        cacheControl: '3600',
        upsert: false,
        contentType: file.type || 'application/octet-stream'
      })

    if (error) {
      throw error
    }

    // Get public URL
    const { data: { publicUrl } } = supabase.storage
      .from('assets')
      .getPublicUrl(filePath)

    return { url: publicUrl, path: filePath }
  } catch (error) {
    console.error('Error uploading ticket attachment:', error)
    return null
  }
}

export async function createTicket(state: ActionState, formData: FormData): Promise<ActionState> {
  try {
    // Extract form data
    const title = formData.get("title") as string
    const category = formData.get("category") as string
    const priority = formData.get("priority") as string || 'medium'
    
    // Get current authenticated user
    const currentUserId = await getCurrentUserId()
    if (!currentUserId) {
      return { error: "Authentication required" }
    }

    // Get user profile for department and subsidiary
    const supabase = await createClient()
    const { data: userProfile } = await supabase
      .from('profiles')
      .select('department, subsidiary, email, full_name')
      .eq('id', currentUserId)
      .single()

    const currentUserDepartment = userProfile?.department || 'General'
    const currentUserSubsidiary = userProfile?.subsidiary || 'Main'

    if (!title || !category) {
      return { error: "Title and category are required" }
    }

    // Create ticket data with creator as initial participant
    const ticketData = {
      title: title.trim(),
      description: title.trim(), // Use title as description for now, required by database
      category: category,
      priority: priority,
      status: 'open',
      ticket_type: 'request',
      created_by: currentUserId,
      department: currentUserDepartment,
      subsidiary: currentUserSubsidiary,
      participants: [
        {
          type: 'user',
          value: currentUserId,
          is_creator: true, // Mark as creator so they can't be removed
          added_at: new Date().toISOString()
        }
      ],
      // ticket_number will be auto-generated by the database trigger
    }

    // Insert ticket into database
    const { data: ticket, error: ticketError } = await supabaseAdmin
      .from('tickets')
      .insert(ticketData)
      .select()
      .single()

    if (ticketError) {
      console.error("Error creating ticket:", ticketError)
      return { error: ticketError.message }
    }

    // Log the ticket creation
    try {
      await supabaseAdmin
        .from('logs')
        .insert({
          action: 'ticket_created',
          entity_type: 'ticket',
          entity_id: ticket.id,
          user_email: userProfile?.email || 'unknown@internal.com',
          user_id: currentUserId,
          description: `Ticket created: ${ticket.title}`,
          category: 'tickets',
          metadata: {
            ticket_id: ticket.id,
            ticket_number: ticket.ticket_number,
            title: ticket.title,
            category: ticket.category,
            priority: ticket.priority
          }
        })
      console.log('✅ Ticket creation logged')
    } catch (logError) {
      console.warn('⚠️ Failed to log ticket creation:', logError)
      // Don't fail the main operation if logging fails
    }

    console.log("Ticket created successfully:", ticket)
    
    // Send email notifications (non-blocking)
    try {
      const { sendEmailToRecipients, sendEmail, getAdminEmails } = await import('@/lib/services/email-service')
      const { 
        getTicketCreatedAdminEmail, 
        getTicketCreatedCreatorEmail 
      } = await import('@/lib/services/email-templates')
      
      // Get admin emails
      const adminEmails = await getAdminEmails()
      
      // Get creator email
      const creatorEmail = userProfile?.email
      
      // Send admin notification email
      if (adminEmails.length > 0) {
        const adminEmailHtml = getTicketCreatedAdminEmail({
          ticketNumber: ticket.ticket_number || `#${ticket.id.slice(0, 8)}`,
          title: ticket.title,
          ownerName: userProfile?.full_name || 'Unknown',
          ownerEmail: creatorEmail || 'unknown@internal.com',
          ticketId: ticket.id,
        })
        
        const adminResults = await sendEmailToRecipients(
          adminEmails,
          `Nouveau ticket créé: ${ticket.ticket_number || ticket.title}`,
          adminEmailHtml
        )
        
        const adminSuccessCount = adminResults.filter(r => r.success).length
        if (adminSuccessCount > 0) {
          console.log(`✅ Email notifications sent to ${adminSuccessCount} admin(s)`)
        }
        if (adminSuccessCount < adminResults.length) {
          console.warn(`⚠️ Failed to send emails to ${adminResults.length - adminSuccessCount} admin(s)`)
        }
      }
      
      // Send creator confirmation email (only if not admin)
      if (creatorEmail && !adminEmails.includes(creatorEmail)) {
        const creatorEmailHtml = getTicketCreatedCreatorEmail({
          ticketNumber: ticket.ticket_number || `#${ticket.id.slice(0, 8)}`,
          title: ticket.title,
          ticketId: ticket.id,
        })
        
        const creatorResult = await sendEmail({
          to: creatorEmail,
          subject: `Votre ticket a été créé: ${ticket.ticket_number || ticket.title}`,
          html: creatorEmailHtml,
        })
        
        if (creatorResult.success) {
          console.log(`✅ Confirmation email sent to ticket creator`)
        } else {
          console.warn(`⚠️ Failed to send confirmation email to creator: ${creatorResult.error}`)
        }
      }
    } catch (emailError) {
      // Don't block ticket creation if email fails
      console.error('⚠️ Error sending email notifications:', emailError)
    }
    
    revalidatePath("/dashboard/tickets")
    revalidatePath(`/dashboard/tickets/${ticket.id}`)
    
    return { success: true, ticket: ticket }
    
  } catch (error) {
    console.error("Error creating ticket:", error)
    return { error: "Failed to create ticket" }
  }
}

// Simple wrapper for direct form submission
export async function createTicketSimple(formData: FormData) {
  // Note: createTicket will handle redirect, so this function may not return normally
  return await createTicket(null, formData)
}

/**
 * Server action to upload attachments and return their URLs
 */
export async function uploadTicketAttachments(ticketId: string, files: File[]) {
  try {
    console.log(`📁 Uploading ${files.length} attachments for ticket ${ticketId}`)
    
    const uploadPromises = files.map(async (file) => {
      const uploadResult = await uploadTicketAttachment(file, ticketId, supabaseAdmin)
      if (!uploadResult) {
        throw new Error(`Failed to upload file: ${file.name}`)
      }
      
      return {
        id: uuidv4(),
        name: file.name,
        size: formatFileSize(file.size),
        type: file.type,
        url: uploadResult.url,
        path: uploadResult.path
      }
    })

    const uploadedAttachments = await Promise.all(uploadPromises)
    console.log('✅ All attachments uploaded successfully')
    
    return { success: true, attachments: uploadedAttachments }
  } catch (error) {
    console.error('❌ Error uploading attachments:', error)
    return { success: false, error: error instanceof Error ? error.message : 'Upload failed' }
  }
}

// Function to get all tickets (with access control)
export async function getTickets() {
  try {
    // Get current authenticated user
    const currentUserId = await getCurrentUserId()
    if (!currentUserId) {
      console.error("No authenticated user found")
      return []
    }

    console.log("🔍 Fetching tickets for user:", currentUserId)

    // Get current user's role from profiles table
    const { data: currentUser, error: userError } = await supabaseAdmin
      .from('profiles')
      .select('role')
      .eq('id', currentUserId)
      .single()

    if (userError) {
      console.error("❌ Error getting user role:", userError)
      return []
    }

    const isAdmin = currentUser?.role === 'admin'
    console.log("👤 User role:", currentUser?.role, "Is admin:", isAdmin)

    // If admin, get all tickets
    if (isAdmin) {
      console.log("🔍 Admin user - fetching ALL tickets")
      
      const { data: allTickets, error: allTicketsError } = await supabaseAdmin
        .from('tickets')
        .select(`
          *,
          creator:profiles!tickets_created_by_fkey(full_name, avatar_url)
        `)
        .order('created_at', { ascending: false })

      if (allTicketsError) {
        console.error("❌ Error fetching all tickets:", allTicketsError)
        return []
      }

      // Transform admin data to match expected format
      const transformedTickets = allTickets?.map(ticket => ({
        ...ticket,
        creator_name: ticket.creator?.full_name || null,
        creator_avatar: ticket.creator?.avatar_url || null,
        last_message_preview: null,
        participants: ticket.participants || []
      })) || []

      console.log("✅ Admin fetched all tickets:", transformedTickets.length)
      return transformedTickets
    }

    // Non-admin: Use existing logic for user-specific tickets
    console.log("🔍 Regular user - fetching user-specific tickets")

    // Try the database function, but be ready for fallback
    let { data: tickets, error } = await supabaseAdmin
      .rpc('get_user_accessible_tickets', { p_user_id: currentUserId })

    if (error) {
      console.error("❌ Error with RPC function:", error)
      
      // Fallback: Try direct query for tickets created by this user
      console.log("🔄 Trying fallback query...")
      const { data: fallbackTickets, error: fallbackError } = await supabaseAdmin
        .from('tickets')
        .select(`
          *,
          creator:profiles!tickets_created_by_fkey(full_name, avatar_url)
        `)
        .eq('created_by', currentUserId)
        .order('created_at', { ascending: false })

      if (fallbackError) {
        console.error("❌ Fallback query also failed:", fallbackError)
        
        // Final fallback: Basic ticket query
        console.log("🔄 Trying basic ticket query...")
        const { data: basicTickets, error: basicError } = await supabaseAdmin
          .from('tickets')
          .select('*')
          .eq('created_by', currentUserId)
          .order('created_at', { ascending: false })

        if (basicError) {
          console.error("❌ Basic query also failed:", basicError)
          return []
        }

        // Transform basic data
        const basicTransformed = basicTickets?.map(ticket => ({
          ...ticket,
          creator_name: null,
          creator_avatar: null,
          last_message_preview: null,
          participants: ticket.participants || []
        })) || []

        console.log("✅ Basic tickets found:", basicTransformed)
        return basicTransformed
      }

      // Transform fallback data to match expected format
      const transformedTickets = fallbackTickets?.map(ticket => ({
        ...ticket,
        creator_name: ticket.creator?.full_name || null,
        creator_avatar: ticket.creator?.avatar_url || null,
        last_message_preview: null,
        participants: ticket.participants || []
      })) || []

      // console.log("✅ Fallback tickets found:", transformedTickets)
      return transformedTickets
    }

    console.log("✅ Fetched tickets via RPC:", tickets)
    console.log("📊 Number of tickets:", tickets?.length || 0)

    return tickets || []
  } catch (error) {
    console.error("💥 Exception fetching tickets:", error)
    return []
  }
}

// Function to get a single ticket with messages
export async function getTicketWithMessages(ticketId: string) {
  try {
    // Get current authenticated user
    const currentUserId = await getCurrentUserId()
    if (!currentUserId) {
      console.error("No authenticated user found")
      return null
    }

    console.log("🔍 Getting ticket with messages:", ticketId)

    // Try the SQL function first
    const { data: ticketData, error: rpcError } = await supabaseAdmin
      .rpc('get_ticket_with_messages', { 
        p_ticket_id: ticketId, 
        p_user_id: currentUserId 
      })

    if (rpcError) {
      console.error("❌ RPC function failed:", rpcError)
      
      // Fallback: Get ticket and messages separately
      console.log("🔄 Using fallback approach...")
      
      // Get ticket details
      const { data: ticket, error: ticketError } = await supabaseAdmin
        .from('tickets')
        .select(`
          *,
          creator:profiles!tickets_created_by_fkey(
            id, full_name, email, avatar_url, role
          ),
          assignee:profiles!tickets_assigned_to_fkey(
            id, full_name, email, avatar_url, role
          )
        `)
        .eq('id', ticketId)
        .single()

      if (ticketError) {
        console.error("❌ Error fetching ticket:", ticketError)
        return null
      }

      // Get messages with enhanced sender details
      const { data: messages, error: messagesError } = await supabaseAdmin
        .from('ticket_messages')
        .select(`
          *,
          sender:profiles!ticket_messages_sender_id_fkey(
            id, full_name, email, avatar_url, role, department, created_at, subsidiary
          )
        `)
        .eq('ticket_id', ticketId)
        .is('deleted_at', null)
        .order('created_at', { ascending: true })

      console.log("🔍 Messages:", messages)
      if (messagesError) {
        console.error("❌ Error fetching messages from view:", messagesError)
        
        // Fallback: Get messages directly with manual join
        console.log("🔄 Trying direct message query...")
        const { data: directMessages, error: directError } = await supabaseAdmin
          .from('ticket_messages')
          .select(`
            *,
            sender:profiles!ticket_messages_sender_id_fkey(
              id, full_name, email, avatar_url, role, department, created_at
            )
          `)
          .eq('ticket_id', ticketId)
          .is('deleted_at', null)
          .order('created_at', { ascending: true })

        if (directError) {
          console.error("❌ Direct message query also failed:", directError)
          return { ...ticket, messages: [] }
        }

        // Transform direct messages to match expected format
        const transformedDirectMessages = directMessages?.map(msg => ({
          ...msg,
          sender: msg.sender || {
            id: msg.sender_id,
            full_name: null,
            email: null,
            avatar_url: null,
            role: null,
            department: null,
            created_at: null
          }
        })) || []
        
        // Enhance with ticket counts
        const enhancedDirectMessages = await enhanceMessagesWithTicketCounts(transformedDirectMessages)
        
        console.log("✅ Direct messages retrieved:", enhancedDirectMessages)
        return { ...ticket, messages: enhancedDirectMessages }
      }

      // Enhance messages with ticket counts
      const enhancedMessages = await enhanceMessagesWithTicketCounts(messages || [])
      
      console.log("✅ Fallback data retrieved:", { ticket, messages: enhancedMessages })
      return { ...ticket, messages: enhancedMessages }
    }

    // Process RPC data into structured format
    if (ticketData && ticketData.length > 0) {
      const firstRow = ticketData[0]
      const ticket = {
        id: firstRow.ticket_id,
        ticket_number: firstRow.ticket_number,
        title: firstRow.title,
        description: firstRow.description,
        status: firstRow.status,
        priority: firstRow.priority,
        department: firstRow.department,
        subsidiary: firstRow.subsidiary,
        category: firstRow.category,
        created_by: firstRow.created_by,
        assigned_to: firstRow.assigned_to,
        created_at: firstRow.created_at,
        updated_at: firstRow.updated_at,
        participants: firstRow.participants,
        creator: {
          id: firstRow.created_by,
          full_name: firstRow.creator_name,
          email: firstRow.creator_email,
          avatar_url: firstRow.creator_avatar
        },
        assignee: firstRow.assignee_name ? {
          id: firstRow.assigned_to,
          full_name: firstRow.assignee_name,
          email: firstRow.assignee_email,
          avatar_url: firstRow.assignee_avatar
        } : null
      }

      const messages = ticketData
        .filter((row: any) => row.message_id)
        .map((row: any) => ({
          id: row.message_id,
          content: row.message_content,
          content_html: row.message_content_html,
          message_type: row.message_type,
          created_at: row.message_created_at,
          attachments: row.message_attachments,
          reply_to_message_id: row.message_reply_to,
          sender: {
            id: row.sender_id,
            full_name: row.sender_name,
            email: row.sender_email,
            avatar_url: row.sender_avatar,
            role: row.sender_role
          }
        }))

      // Enhance RPC messages with ticket counts
      const enhancedRpcMessages = await enhanceMessagesWithTicketCounts(messages)
      
      console.log("✅ RPC data processed:", { ticket, messages: enhancedRpcMessages })
      return { ...ticket, messages: enhancedRpcMessages }
    }

    return null
  } catch (error) {
    console.error("💥 Error fetching ticket with messages:", error)
    return null
  }
}

// Function to send a message to a ticket
export async function sendTicketMessage(
  ticketId: string,
  content: string,
  contentHtml?: string,
  attachments?: any[],
  replyToMessageId?: string
) {
  try {
    // Get current authenticated user
    const currentUserId = await getCurrentUserId()
    if (!currentUserId) {
      return { success: false, error: "Authentication required" }
    }

    console.log("📤 Sending message to ticket:", { ticketId, content: content.substring(0, 50) + "..." })

    if (!ticketId || !content) {
      return { success: false, error: "Ticket ID and content are required" }
    }

    // Try the SQL function first
    const { data: messageId, error: rpcError } = await supabaseAdmin
      .rpc('add_ticket_message', {
        p_ticket_id: ticketId,
        p_sender_id: currentUserId,
        p_content: content.trim(),
        p_content_html: contentHtml || `<p>${content.trim()}</p>`,
        p_attachments: attachments ? JSON.stringify(attachments) : '[]',
        p_message_type: 'message',
        p_is_internal: false,
        p_reply_to_message_id: replyToMessageId || null
      })

    if (rpcError) {
      console.error("❌ RPC function failed:", rpcError)
      
      // Fallback: Direct insert
      console.log("🔄 Using fallback insert...")
      const { data: message, error: insertError } = await supabaseAdmin
        .from('ticket_messages')
        .insert({
          ticket_id: ticketId,
          sender_id: currentUserId,
          content: content.trim(),
          content_html: contentHtml || `<p>${content.trim()}</p>`,
          attachments: attachments || [],
          message_type: 'message',
          is_internal: false,
          reply_to_message_id: replyToMessageId || null
        })
        .select()
        .single()

      if (insertError) {
        console.error("❌ Error adding message:", insertError)
        return { success: false, error: insertError.message }
      }

      console.log("✅ Message added via fallback:", message)
      revalidatePath(`/dashboard/tickets/${ticketId}`)
      revalidatePath("/dashboard/tickets")
      return { success: true, messageId: message.id }
    }

    console.log("✅ Message added via RPC:", messageId)
    revalidatePath(`/dashboard/tickets/${ticketId}`)
    revalidatePath("/dashboard/tickets")
    return { success: true, messageId }
    
  } catch (error) {
    console.error("💥 Error sending message:", error)
    return { success: false, error: "Failed to send message" }
  }
}

// Legacy function for backward compatibility (updated to use messages)
export async function addTicketComment(state: ActionState, formData: FormData): Promise<ActionState> {
  try {
    const ticketId = formData.get("ticket_id") as string
    const content = formData.get("content") as string
    const contentHtml = formData.get("content_html") as string

    const result = await sendTicketMessage(ticketId, content, contentHtml)
    
    if (result.success) {
      return { success: true }
    } else {
      return { error: result.error || "Failed to add comment" }
    }
  } catch (error) {
    console.error("Error in addTicketComment:", error)
    return { error: "Failed to add comment" }
  }
}

// Function to update ticket status
export async function updateTicketStatus(ticketId: string, status: string) {
  try {
    // Get current authenticated user
    const currentUserId = await getCurrentUserId()
    if (!currentUserId) {
      return { error: "Authentication required" }
    }

    // Check if user can edit this ticket
    const { data: hasAccess, error: accessError } = await supabaseAdmin
      .rpc('can_user_access_ticket', { 
        p_ticket_id: ticketId, 
        p_user_id: currentUserId 
      })

    if (accessError || !hasAccess) {
      return { error: "You don't have permission to update this ticket" }
    }

    const updateData: any = { status }
    
    // Set resolved/closed timestamps
    if (status === 'resolved') {
      updateData.resolved_at = new Date().toISOString()
    } else if (status === 'closed') {
      updateData.closed_at = new Date().toISOString()
    }

    const { data: ticket, error } = await supabaseAdmin
      .from('tickets')
      .update(updateData)
      .eq('id', ticketId)
      .select()
      .single()

    if (error) {
      console.error("Error updating ticket status:", error)
      return { error: error.message }
    }

    revalidatePath(`/dashboard/tickets/${ticketId}`)
    revalidatePath("/dashboard/tickets")
    return { success: true, data: ticket }
    
  } catch (error) {
    console.error("Error updating ticket status:", error)
    return { error: "Failed to update ticket status" }
  }
}

// Function to resolve ticket with optional resolution notes
export async function resolveTicket(ticketId: string, resolutionNotes?: string) {
  try {
    // Get current authenticated user
    const currentUserId = await getCurrentUserId()
    if (!currentUserId) {
      return { error: "Authentication required" }
    }

    // Check if user can edit this ticket
    const { data: hasAccess, error: accessError } = await supabaseAdmin
      .rpc('can_user_access_ticket', { 
        p_ticket_id: ticketId, 
        p_user_id: currentUserId 
      })

    if (accessError || !hasAccess) {
      return { error: "You don't have permission to resolve this ticket" }
    }

    const updateData: any = { 
      status: 'resolved',
      resolved_at: new Date().toISOString()
    }
    
    if (resolutionNotes && resolutionNotes.trim()) {
      updateData.resolution_notes = resolutionNotes.trim()
    }

    const { data: ticket, error } = await supabaseAdmin
      .from('tickets')
      .update(updateData)
      .eq('id', ticketId)
      .select()
      .single()

    if (error) {
      console.error("Error resolving ticket:", error)
      return { error: error.message }
    }

    revalidatePath(`/dashboard/tickets/${ticketId}`)
    revalidatePath("/dashboard/tickets")
    return { success: true, data: ticket }
    
  } catch (error) {
    console.error("Error resolving ticket:", error)
    return { error: "Failed to resolve ticket" }
  }
}

// Function to mark ticket as read
export async function markTicketAsRead(ticketId: string) {
  try {
    // Get current authenticated user
    const currentUserId = await getCurrentUserId()
    if (!currentUserId) {
      return { error: "Authentication required" }
    }

    const { error } = await supabaseAdmin
      .rpc('mark_ticket_as_read', { 
        p_ticket_id: ticketId, 
        p_user_id: currentUserId 
      })

    if (error) {
      console.error("Error marking ticket as read:", error)
      return { error: error.message }
    }

    revalidatePath(`/dashboard/tickets/${ticketId}`)
    revalidatePath("/dashboard/tickets")
    return { success: true }
    
  } catch (error) {
    console.error("Error marking ticket as read:", error)
    return { error: "Failed to mark ticket as read" }
  }
}

// ===================================================================
// PARTICIPANT MANAGEMENT FUNCTIONS
// ===================================================================

// Add participant to ticket
export async function addTicketParticipant(
  ticketId: string,
  type: 'user' | 'department' | 'subsidiary',
  value: string,
  actionUserId?: string // User who performed the action
) {
  try {
    console.log('➕ Adding participant:', { ticketId, type, value })
    
    // Check if trying to add the creator (they should already be a participant)
    if (type === 'user') {
      const { data: ticketData, error: ticketError } = await supabaseAdmin
        .from('tickets')
        .select('participants, created_by')
        .eq('id', ticketId)
        .single()

      if (ticketError) {
        console.error('❌ Error getting ticket data:', ticketError)
        return { success: false, error: ticketError.message }
      }

      // Check if this is the creator
      const isCreator = value === ticketData.created_by
      if (isCreator) {
        console.log('ℹ️ Creator is already a participant')
        return { success: true, message: "Creator is already a participant" }
      }
    }
    
    // Try the RPC function first
    const { data, error } = await supabaseAdmin.rpc('add_participant_simple', {
      p_ticket_id: ticketId,
      p_type: type,
      p_value: value
    })

    if (error) {
      console.error('❌ RPC function failed:', error)
      
      // Fallback: manually update the participants array
      console.log('🔄 Using fallback approach...')
      
      // Get current participants
      const { data: ticketData, error: getError } = await supabaseAdmin
        .from('tickets')
        .select('participants')
        .eq('id', ticketId)
        .single()
      
      if (getError) {
        console.error('❌ Error getting current participants:', getError)
        return { success: false, error: getError.message }
      }
      
      const currentParticipants = ticketData?.participants || []
      const newParticipant = { 
        type, 
        value,
        added_at: new Date().toISOString()
      }
      
      // Check if participant already exists
      const exists = currentParticipants.some((p: any) => p.type === type && p.value === value)
      if (exists) {
        console.log('ℹ️ Participant already exists')
        return { success: true }
      }
      
      // Add new participant
      const updatedParticipants = [...currentParticipants, newParticipant]
      
      const { error: updateError } = await supabaseAdmin
        .from('tickets')
        .update({ participants: updatedParticipants })
        .eq('id', ticketId)
      
      if (updateError) {
        console.error('❌ Error updating participants:', updateError)
        return { success: false, error: updateError.message }
      }
      
      console.log('✅ Participant added successfully via fallback')
    } else {
      console.log('✅ Participant added successfully via RPC')
    }

    // Log the participant addition
    try {
      // Get action user info if provided
      let actionUserEmail = 'system@internal.com'
      if (actionUserId) {
        const { data: userProfile } = await supabaseAdmin
          .from('profiles')
          .select('email')
          .eq('id', actionUserId)
          .single()
        if (userProfile?.email) {
          actionUserEmail = userProfile.email
        }
      }

      await supabaseAdmin
        .from('logs')
        .insert({
          action: 'participant_added',
          entity_type: 'ticket',
          entity_id: ticketId,
          user_email: actionUserEmail,
          user_id: actionUserId || null,
          description: `Participant added: ${type} - ${value}`,
          category: 'tickets',
          metadata: {
            participant_type: type,
            participant_value: value,
            ticket_id: ticketId
          }
        })
      console.log('✅ Participant addition logged')
    } catch (logError) {
      console.warn('⚠️ Failed to log participant addition:', logError)
      // Don't fail the main operation if logging fails
    }

    // Send email notification to participant (if user type)
    if (type === 'user') {
      try {
        const { sendEmail } = await import('@/lib/services/email-service')
        const { getParticipantAddedEmail } = await import('@/lib/services/email-templates')
        
        // Get ticket details
        const { data: ticketData, error: ticketError } = await supabaseAdmin
          .from('tickets')
          .select('title, ticket_number, created_by')
          .eq('id', ticketId)
          .single()
        
        if (!ticketError && ticketData) {
          // Get creator profile
          const { data: creatorProfile } = await supabaseAdmin
            .from('profiles')
            .select('full_name')
            .eq('id', ticketData.created_by)
            .single()
          
          // Get participant email
          const { data: participantProfile } = await supabaseAdmin
            .from('profiles')
            .select('email, full_name')
            .eq('id', value)
            .single()
          
          // Get who added them
          let addedByName = 'System'
          if (actionUserId) {
            const { data: addedByProfile } = await supabaseAdmin
              .from('profiles')
              .select('full_name')
              .eq('id', actionUserId)
              .single()
            
            if (addedByProfile?.full_name) {
              addedByName = addedByProfile.full_name
            }
          }
          
          // Send email if participant has email
          if (participantProfile?.email) {
            const emailHtml = getParticipantAddedEmail({
              ticketNumber: ticketData.ticket_number || `#${ticketId.slice(0, 8)}`,
              title: ticketData.title,
              ownerName: creatorProfile?.full_name || 'Unknown',
              addedBy: addedByName,
              ticketId: ticketId,
            })
            
            const emailResult = await sendEmail({
              to: participantProfile.email,
              subject: `Vous avez été ajouté au ticket: ${ticketData.ticket_number || ticketData.title}`,
              html: emailHtml,
            })
            
            if (emailResult.success) {
              console.log(`✅ Participant notification email sent to ${participantProfile.email}`)
            } else {
              console.warn(`⚠️ Failed to send participant notification email: ${emailResult.error}`)
            }
          }
        }
      } catch (emailError) {
        // Don't block participant addition if email fails
        console.error('⚠️ Error sending participant notification email:', emailError)
      }
    }

    revalidatePath('/dashboard/tickets')
    revalidatePath(`/dashboard/tickets/${ticketId}`)
    return { success: true }
  } catch (error) {
    console.error('💥 Exception in addTicketParticipant:', error)
    return { success: false, error: 'Failed to add participant' }
  }
}

// Remove participant from ticket
export async function removeTicketParticipant(
  ticketId: string,
  type: 'user' | 'department' | 'subsidiary',
  value: string,
  actionUserId?: string // User who performed the action
) {
  try {
    // Check if trying to remove the creator
    if (type === 'user') {
      const { data: ticketData, error: ticketError } = await supabaseAdmin
        .from('tickets')
        .select('participants, created_by')
        .eq('id', ticketId)
        .single()

      if (ticketError) {
        console.error('❌ Error getting ticket data:', ticketError)
        return { success: false, error: ticketError.message }
      }

      // Check if this is the creator (either by is_creator flag or by matching created_by)
      const isCreator = ticketData?.participants?.some((p: any) => 
        p.type === 'user' && 
        p.value === value && 
        (p.is_creator === true || value === ticketData.created_by)
      )

      if (isCreator) {
        return { success: false, error: "Cannot remove the ticket creator from participants" }
      }
    }

    const { data, error } = await supabaseAdmin.rpc('remove_participant_simple', {
      p_ticket_id: ticketId,
      p_type: type,
      p_value: value
    })

    if (error) {
      console.error('Error removing participant:', error)
      return { success: false, error: error.message }
    }

    // Log the participant removal
    try {
      // Get action user info if provided
      let actionUserEmail = 'system@internal.com'
      if (actionUserId) {
        const { data: userProfile } = await supabaseAdmin
          .from('profiles')
          .select('email')
          .eq('id', actionUserId)
          .single()
        if (userProfile?.email) {
          actionUserEmail = userProfile.email
        }
      }

      await supabaseAdmin
        .from('logs')
        .insert({
          action: 'participant_removed',
          entity_type: 'ticket',
          entity_id: ticketId,
          user_email: actionUserEmail,
          user_id: actionUserId || null,
          description: `Participant removed: ${type} - ${value}`,
          category: 'tickets',
          metadata: {
            participant_type: type,
            participant_value: value,
            ticket_id: ticketId
          }
        })
      console.log('✅ Participant removal logged')
    } catch (logError) {
      console.warn('⚠️ Failed to log participant removal:', logError)
      // Don't fail the main operation if logging fails
    }

    revalidatePath('/dashboard/tickets')
    revalidatePath(`/dashboard/tickets/${ticketId}`)
    return { success: true }
  } catch (error) {
    console.error('Error in removeTicketParticipant:', error)
    return { success: false, error: 'Failed to remove participant' }
  }
}

// Get participant details for a ticket
export async function getTicketParticipantDetails(ticketId: string) {
  try {
    console.log('🔍 Getting participant details for ticket:', ticketId)
    
    // First, let's try to get the raw participants from the tickets table
    const { data: ticketData, error: ticketError } = await supabaseAdmin
      .from('tickets')
      .select('participants')
      .eq('id', ticketId)
      .single()

    if (ticketError) {
      console.error('❌ Error getting ticket data:', ticketError)
      return []
    }

    console.log('📋 Raw participants from ticket:', ticketData?.participants)

    // Try the RPC function
    const { data, error } = await supabaseAdmin.rpc('get_ticket_participant_details', {
      p_ticket_id: ticketId
    })

    if (error) {
      console.error('❌ Error with RPC function:', error)
      
      // Fallback: manually parse participants
      if (ticketData?.participants && Array.isArray(ticketData.participants)) {
        console.log('🔄 Using fallback participant parsing...')
        const fallbackData = []
        
        for (const participant of ticketData.participants) {
          const participantDetail = {
            participant_type: participant.type,
            participant_value: participant.value,
            user_id: participant.type === 'user' ? participant.value : null,
            user_name: null,
            user_email: null,
            user_avatar: null,
            user_role: null,
            department_name: participant.type === 'department' ? participant.value : null,
            subsidiary_name: participant.type === 'subsidiary' ? participant.value : null
          }
          
          // If it's a user, try to get user details
          if (participant.type === 'user') {
            try {
              const { data: userData, error: userError } = await supabaseAdmin
                .from('profiles')
                .select('full_name, email, avatar_url, role')
                .eq('id', participant.value)
                .single()
              
              if (!userError && userData) {
                participantDetail.user_name = userData.full_name
                participantDetail.user_email = userData.email
                participantDetail.user_avatar = userData.avatar_url
                participantDetail.user_role = userData.role
              }
            } catch (userFetchError) {
              console.warn('⚠️ Could not fetch user details for:', participant.value)
            }
          }
          
          fallbackData.push(participantDetail)
        }
        
        console.log('✅ Fallback participants processed:', fallbackData)
        return fallbackData
      }
      
      return []
    }

    console.log('✅ RPC function returned:', data)
    return data || []
  } catch (error) {
    console.error('💥 Exception in getTicketParticipantDetails:', error)
    return []
  }
}

// Search users for adding as participants
export async function searchUsersForParticipants(query: string, limit: number = 10) {
  try {
    const { data, error } = await supabaseAdmin
      .from('profiles')
      .select('id, full_name, email, avatar_url, role, department, subsidiary')
      .or(`full_name.ilike.%${query}%,email.ilike.%${query}%`)
      .limit(limit)

    if (error) {
      console.error('Error searching users:', error)
      return []
    }

    return data || []
  } catch (error) {
    console.error('Error in searchUsersForParticipants:', error)
    return []
  }
}

// Get available departments and subsidiaries
export async function getDepartmentsAndSubsidiaries() {
  try {
    const { data, error } = await supabaseAdmin
      .from('profiles')
      .select('department, subsidiary')
      .not('department', 'is', null)
      .not('subsidiary', 'is', null)

    if (error) {
      console.error('Error getting departments:', error)
      return { departments: [], subsidiaries: [] }
    }

    const departments = [...new Set(data.map(item => item.department))].filter(Boolean)
    const subsidiaries = [...new Set(data.map(item => item.subsidiary))].filter(Boolean)

    return { departments, subsidiaries }
  } catch (error) {
    console.error('Error in getDepartmentsAndSubsidiaries:', error)
    return { departments: [], subsidiaries: [] }
  }
}

// Get enhanced user profile for message tooltips
export async function getUserProfileStats(userId: string) {
  try {
    const { data: profile, error: profileError } = await supabaseAdmin
      .from('profiles')
      .select('id, full_name, email, role, department, subsidiary, created_at, avatar_url')
      .eq('id', userId)
      .single()

    if (profileError) {
      console.error('Error getting user profile:', profileError)
      return null
    }

    // Get tickets created count
    const { count: ticketsCreated, error: ticketsError } = await supabaseAdmin
      .from('tickets')
      .select('*', { count: 'exact', head: true })
      .eq('created_by', userId)

    if (ticketsError) {
      console.warn('Error getting tickets count:', ticketsError)
    }

    // Format joined date
    const joinedDate = profile.created_at ? 
      new Date(profile.created_at).toLocaleDateString('en-US', { 
        year: 'numeric', 
        month: 'short' 
      }) : 
      'Unknown'

    return {
      id: profile.id,
      full_name: profile.full_name,
      email: profile.email,
      role: profile.role,
      department: profile.department,
      subsidiary: profile.subsidiary,
      avatar_url: profile.avatar_url,
      joinedDate,
      ticketsCreated: ticketsCreated || 0
    }
  } catch (error) {
    console.error('Error in getUserProfileStats:', error)
    return null
  }
}


export async function getCategories() {
  const { data, error } = await supabaseAdmin
    .from('categories')
    .select('*')
    .eq('is_active', true)
  return data
}

/**
 * Delete a ticket and all its messages
 */
export async function deleteTicket(ticketId: string) {
  try {
    // Get current authenticated user
    const currentUserId = await getCurrentUserId()
    if (!currentUserId) {
      return { success: false, error: "Authentication required" }
    }

    console.log("🗑️ Deleting ticket:", ticketId, "by user:", currentUserId)

    // Get user role to check permissions
    const { data: currentUser, error: userError } = await supabaseAdmin
      .from('profiles')
      .select('role, email')
      .eq('id', currentUserId)
      .single()

    if (userError) {
      console.error("❌ Error getting user role:", userError)
      return { success: false, error: "Failed to verify permissions" }
    }

    // Get ticket details to check ownership and for logging
    const { data: ticket, error: ticketError } = await supabaseAdmin
      .from('tickets')
      .select('*')
      .eq('id', ticketId)
      .single()

    if (ticketError) {
      console.error("❌ Error getting ticket:", ticketError)
      return { success: false, error: "Ticket not found" }
    }

    // Check permissions: Admin can delete any ticket, users can only delete their own tickets
    const isAdmin = currentUser?.role === 'admin'
    const isCreator = ticket.created_by === currentUserId
    
    if (!isAdmin && !isCreator) {
      console.log("❌ Permission denied: User is not admin or creator")
      return { success: false, error: "You don't have permission to delete this ticket" }
    }

    console.log("✅ Permission check passed:", { isAdmin, isCreator })

    // Delete ticket messages first (due to foreign key constraints)
    const { error: messagesError } = await supabaseAdmin
      .from('ticket_messages')
      .delete()
      .eq('ticket_id', ticketId)

    if (messagesError) {
      console.error("❌ Error deleting ticket messages:", messagesError)
      return { success: false, error: "Failed to delete ticket messages" }
    }

    console.log("✅ Ticket messages deleted")

    // Delete the ticket
    const { error: deleteError } = await supabaseAdmin
      .from('tickets')
      .delete()
      .eq('id', ticketId)

    if (deleteError) {
      console.error("❌ Error deleting ticket:", deleteError)
      return { success: false, error: "Failed to delete ticket" }
    }

    console.log("✅ Ticket deleted successfully")

    // Log the ticket deletion
    try {
      await supabaseAdmin
        .from('logs')
        .insert({
          action: 'ticket_deleted',
          entity_type: 'ticket',
          entity_id: ticketId,
          user_email: currentUser?.email || 'unknown@internal.com',
          user_id: currentUserId,
          description: `Ticket deleted: ${ticket.title} (${ticket.ticket_number})`,
          category: 'tickets',
          metadata: {
            ticket_id: ticketId,
            ticket_number: ticket.ticket_number,
            title: ticket.title,
            category: ticket.category,
            priority: ticket.priority,
            deleted_by_role: currentUser?.role || 'unknown'
          }
        })
      console.log('✅ Ticket deletion logged')
    } catch (logError) {
      console.warn('⚠️ Failed to log ticket deletion:', logError)
      // Don't fail the main operation if logging fails
    }

    // Revalidate paths
    revalidatePath("/dashboard/tickets")
    
    return { success: true }
    
  } catch (error) {
    console.error("💥 Error in deleteTicket:", error)
    return { success: false, error: "Failed to delete ticket" }
  }
}