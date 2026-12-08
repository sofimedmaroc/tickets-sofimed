"use server"

import { supabaseAdmin } from "@/lib/supabase-admin"
import { createClient } from "@/utils/supabase/server"
import { revalidatePath } from "next/cache"
import { v4 as uuidv4 } from 'uuid'
import {
  canAdminSetTicketStatus,
  canTransitionTicket,
  getNextWorkTicketStatus,
  getTicketStatusForStep,
  isTicketConversationClosed,
  isTicketStatus,
  isWorkTicketStatus,
  normalizeTicketStatus,
  TICKET_STATUS_FLOW,
  TICKET_STATUS_LABELS,
  type TicketStatus,
} from "@/shared/ticket-status"
import type { Ticket } from "@/types/database"

type MessageSender = Record<string, unknown> & { id?: string | null }
type TicketMessageWithSender = Record<string, unknown> & {
  sender?: MessageSender | null
}
type MessageAttachment = {
  id: string
  name: string
  size: string
  type: string
  url: string
  path?: string
}
type ActionState = {
  error?: string
  success?: boolean
  ticket?: Ticket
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

async function getTicketResolutionConfirmation(ticketId: string) {
  return supabaseAdmin
    .from("logs")
    .select("created_at")
    .eq("action", "ticket_resolution_confirmed")
    .eq("entity_type", "ticket")
    .eq("entity_id", ticketId)
    .maybeSingle()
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
async function enhanceMessagesWithTicketCounts(
  messages: TicketMessageWithSender[]
): Promise<TicketMessageWithSender[]> {
  try {
    // Get unique sender IDs
    const senderIds = [...new Set(messages
      .map(msg => msg.sender?.id)
      .filter((id): id is string => typeof id === 'string' && id.length > 0))]
    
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
    return messages.map(msg => {
      if (!msg.sender?.id) return msg
      return {
        ...msg,
        sender: {
          ...msg.sender,
          tickets_created: ticketCounts[msg.sender.id] || 0
        }
      }
    })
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
  supabase: typeof supabaseAdmin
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
    const { error } = await supabase.storage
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
    const currentUserId = await getCurrentUserId()
    if (!currentUserId) {
      return { success: false, error: "Authentification requise." }
    }

    const { data: hasAccess, error: accessError } = await supabaseAdmin.rpc(
      'can_user_access_ticket_simple',
      { p_ticket_id: ticketId, p_user_id: currentUserId },
    )
    if (accessError) {
      console.error("Error checking attachment access:", accessError)
      return { success: false, error: "Impossible de vérifier l’accès à cette conversation." }
    }
    if (!hasAccess) {
      return { success: false, error: "Vous n’avez pas accès à cette conversation." }
    }

    const { data: ticket, error: ticketError } = await supabaseAdmin
      .from('tickets')
      .select('status, created_by')
      .eq('id', ticketId)
      .maybeSingle()
    if (ticketError) {
      console.error("Error checking ticket status for attachments:", ticketError)
      return { success: false, error: "Impossible de vérifier le statut de cette conversation." }
    }
    if (!ticket) return { success: false, error: "Conversation introuvable." }
    if (isTicketConversationClosed(ticket.status)) {
      return { success: false, error: "Cette conversation est fermée. Les pièces jointes sont désactivées." }
    }
    if (ticket.created_by === currentUserId) {
      const { data: confirmation, error: confirmationError } =
        await getTicketResolutionConfirmation(ticketId)
      if (confirmationError) {
        console.error("Error checking resolution confirmation before attachments:", confirmationError)
        return { success: false, error: "Impossible de vérifier l’état de cette conversation." }
      }
      if (confirmation) {
        return {
          success: false,
          error: "La résolution de ce ticket a déjà été confirmée. Les pièces jointes sont désactivées.",
        }
      }
    }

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
      .select('role, department, subsidiary')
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

    // Query tickets directly so this path does not depend on an optional SQL RPC.
    const ticketSelection = `
      *,
      creator:profiles!tickets_created_by_fkey(full_name, avatar_url)
    `
    const accessibleTicketQueries = [
      supabaseAdmin
        .from('tickets')
        .select(ticketSelection)
        .or(`created_by.eq.${currentUserId},assigned_to.eq.${currentUserId}`)
        .order('created_at', { ascending: false }),
      supabaseAdmin
        .from('tickets')
        .select(ticketSelection)
        .contains('participants', [{ type: 'user', value: currentUserId }])
        .order('created_at', { ascending: false }),
    ]

    if (currentUser.department) {
      accessibleTicketQueries.push(
        supabaseAdmin
          .from('tickets')
          .select(ticketSelection)
          .contains('participants', [{ type: 'department', value: currentUser.department }])
          .order('created_at', { ascending: false }),
      )
    }

    if (currentUser.subsidiary) {
      accessibleTicketQueries.push(
        supabaseAdmin
          .from('tickets')
          .select(ticketSelection)
          .contains('participants', [{ type: 'subsidiary', value: currentUser.subsidiary }])
          .order('created_at', { ascending: false }),
      )
    }

    const [creatorOrAssigneeResult, ...participantResults] = await Promise.all(
      accessibleTicketQueries,
    )
    if (creatorOrAssigneeResult.error) {
      console.error("Error fetching created or assigned tickets:", creatorOrAssigneeResult.error)
      return []
    }

    const participantError = participantResults.find((result) => result.error)?.error
    if (participantError) {
      console.warn(
        "Participant ticket filters are unavailable; showing only tickets created by or assigned to this user.",
        participantError,
      )
    }

    const uniqueTickets = new Map(
      [
        ...(creatorOrAssigneeResult.data ?? []),
        ...participantResults.flatMap((result) => result.data ?? []),
      ]
        .map((ticket) => [ticket.id, ticket]),
    )
    const tickets = Array.from(uniqueTickets.values()).sort((left, right) => {
      const leftMessageDate = left.last_message_at
        ? new Date(left.last_message_at).getTime()
        : null
      const rightMessageDate = right.last_message_at
        ? new Date(right.last_message_at).getTime()
        : null

      if (leftMessageDate !== null && rightMessageDate !== null) {
        return rightMessageDate - leftMessageDate
      }
      if (leftMessageDate !== null) return -1
      if (rightMessageDate !== null) return 1
      return new Date(right.created_at).getTime() - new Date(left.created_at).getTime()
    })

    return tickets.map((ticket) => ({
      ...ticket,
      creator_name: ticket.creator?.full_name || null,
      creator_avatar: ticket.creator?.avatar_url || null,
      last_message_preview: null,
      participants: ticket.participants || [],
    }))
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

    const { data: hasAccess, error: accessError } = await supabaseAdmin.rpc(
      'can_user_access_ticket_simple',
      { p_ticket_id: ticketId, p_user_id: currentUserId },
    )
    if (accessError || !hasAccess) {
      if (accessError) console.error("Error checking ticket access:", accessError)
      return null
    }

    const { data: ticket, error: ticketError } = await supabaseAdmin
      .from('tickets')
      .select('*')
      .eq('id', ticketId)
      .maybeSingle()

    if (ticketError) {
      console.error("Error fetching ticket:", ticketError)
      return null
    }
    if (!ticket) return null

    const [messagesResult, confirmationResult] = await Promise.all([
      supabaseAdmin
        .from('ticket_messages')
        .select('*')
        .eq('ticket_id', ticketId)
        .is('deleted_at', null)
        .order('created_at', { ascending: true }),
      getTicketResolutionConfirmation(ticketId),
    ])

    if (messagesResult.error) {
      console.error("Error fetching ticket messages:", messagesResult.error)
      return null
    }
    if (confirmationResult.error) {
      console.error("Error fetching ticket resolution confirmation:", confirmationResult.error)
      return null
    }
    const messages = messagesResult.data

    const profileIds = [...new Set([
      ticket.created_by,
      ticket.assigned_to,
      ...(messages ?? []).map((message) => message.sender_id)
    ].filter((id): id is string => typeof id === 'string' && id.length > 0))]

    const { data: profiles, error: profilesError } = profileIds.length > 0
      ? await supabaseAdmin
        .from('profiles')
        .select('id, full_name, email, avatar_url, role, department, created_at, subsidiary')
        .in('id', profileIds)
      : { data: [], error: null }

    if (profilesError) {
      console.error("Error fetching ticket participant profiles:", profilesError)
    }

    const profilesById = new Map<string, NonNullable<typeof profiles>[number]>()
    profiles?.forEach((profile) => profilesById.set(profile.id, profile))

    const messagesWithSenders = (messages ?? []).map((message) => ({
      ...message,
      sender: profilesById.get(message.sender_id) ?? {
        id: message.sender_id,
        full_name: null,
        email: null,
        avatar_url: null,
        role: null,
        department: null,
        created_at: null,
        subsidiary: null
      }
    }))
    const enhancedMessages = await enhanceMessagesWithTicketCounts(messagesWithSenders)

    return {
      ...ticket,
      creator: profilesById.get(ticket.created_by) ?? null,
      assignee: ticket.assigned_to ? profilesById.get(ticket.assigned_to) ?? null : null,
      resolution_confirmed_at:
        confirmationResult.data?.created_at ?? (ticket.status === "closed" ? ticket.closed_at : null),
      messages: enhancedMessages
    }
  } catch (error) {
    console.error("💥 Error fetching ticket with messages:", error)
    return null
  }
}

type TicketStatusCheckResult =
  | { success: true; status: string; resolutionConfirmedAt: string | null }
  | { success: false; error: string }

export async function getTicketStatus(
  ticketId: string,
): Promise<TicketStatusCheckResult> {
  try {
    const currentUserId = await getCurrentUserId()
    if (!currentUserId) {
      return { success: false, error: "Authentification requise." }
    }

    const { data: hasAccess, error: accessError } = await supabaseAdmin.rpc(
      "can_user_access_ticket_simple",
      { p_ticket_id: ticketId, p_user_id: currentUserId },
    )
    if (accessError) {
      console.error("Error checking conversation status access:", accessError)
      return { success: false, error: "Impossible de vérifier l’accès à cette conversation." }
    }
    if (!hasAccess) {
      return { success: false, error: "Vous n’avez pas accès à cette conversation." }
    }

    const { data: ticket, error: ticketError } = await supabaseAdmin
      .from("tickets")
      .select("status, created_by, closed_at")
      .eq("id", ticketId)
      .maybeSingle()

    if (ticketError) {
      console.error("Error checking conversation status:", ticketError)
      return { success: false, error: "Impossible de vérifier le statut de cette conversation." }
    }
    if (!ticket) {
      return { success: false, error: "Conversation introuvable." }
    }

    let resolutionConfirmedAt: string | null = null
    if (ticket.created_by === currentUserId) {
      const { data: confirmation, error: confirmationError } =
        await getTicketResolutionConfirmation(ticketId)
      if (confirmationError) {
        console.error("Error checking resolution confirmation status:", confirmationError)
        return { success: false, error: "Impossible de vérifier l’état de cette conversation." }
      }
      resolutionConfirmedAt =
        confirmation?.created_at ?? (ticket.status === "closed" ? ticket.closed_at : null)
    }

    return { success: true, status: ticket.status, resolutionConfirmedAt }
  } catch (error) {
    console.error("Unexpected error checking conversation status:", error)
    return { success: false, error: "Impossible de vérifier le statut de cette conversation." }
  }
}

// Function to send a message to a ticket
export async function sendTicketMessage(
  ticketId: string,
  content: string,
  contentHtml?: string,
  attachments?: MessageAttachment[],
  replyToMessageId?: string
) {
  try {
    if (!ticketId || !content?.trim()) {
      return { success: false, error: "Ticket ID et message requis." }
    }

    const currentUserId = await getCurrentUserId()
    if (!currentUserId) {
      return { success: false, error: "Authentication required" }
    }

    const { data: hasAccess, error: accessError } = await supabaseAdmin.rpc(
      'can_user_access_ticket_simple',
      { p_ticket_id: ticketId, p_user_id: currentUserId },
    )
    if (accessError) {
      console.error("Error checking message access:", accessError)
      return { success: false, error: "Impossible de vérifier l’accès à cette conversation." }
    }
    if (!hasAccess) {
      return { success: false, error: "Vous n’avez pas accès à cette conversation." }
    }

    const { data: ticket, error: ticketError } = await supabaseAdmin
      .from('tickets')
      .select('status, created_by, title, ticket_number')
      .eq('id', ticketId)
      .maybeSingle()
    if (ticketError) {
      console.error("Error checking ticket status before message:", ticketError)
      return { success: false, error: "Impossible de vérifier le statut de cette conversation." }
    }
    if (!ticket) return { success: false, error: "Conversation introuvable." }
    if (isTicketConversationClosed(ticket.status)) {
      return { success: false, error: "Cette conversation est fermée. Vous ne pouvez plus envoyer de message." }
    }
    if (ticket.created_by === currentUserId) {
      const { data: confirmation, error: confirmationError } =
        await getTicketResolutionConfirmation(ticketId)
      if (confirmationError) {
        console.error("Error checking resolution confirmation before message:", confirmationError)
        return { success: false, error: "Impossible de vérifier l’état de cette conversation." }
      }
      if (confirmation) {
        return {
          success: false,
          error: "La résolution de ce ticket a déjà été confirmée. Vous ne pouvez plus envoyer de message.",
        }
      }
    }

    const supabase = await createClient()
    const { data: rpcMessageId, error: rpcError } = await supabase
      .rpc('add_ticket_message', {
        p_ticket_id: ticketId,
        p_sender_id: currentUserId,
        p_content: content.trim(),
        p_content_html: contentHtml || `<p>${content.trim()}</p>`,
        p_attachments: attachments || [],
        p_message_type: 'message',
        p_is_internal: false,
        p_reply_to_message_id: replyToMessageId || null
      })

    let messageId = rpcMessageId
    if (rpcError) {
      console.error("Error adding ticket message:", rpcError)
      if (rpcError.message.includes("ticket_resolution_confirmed")) {
        return {
          success: false,
          error: "La résolution de ce ticket a déjà été confirmée. Vous ne pouvez plus envoyer de message.",
        }
      }
      if (rpcError.message.includes("ticket_closed")) {
        return { success: false, error: "Cette conversation est fermée. Vous ne pouvez plus envoyer de message." }
      }
      if (rpcError.code === "42501") {
        return { success: false, error: "Vous n’avez pas l’autorisation d’envoyer un message dans cette conversation." }
      }

      if (["PGRST202", "PGRST203", "42883"].includes(rpcError.code || "")) {
        console.warn(
          "add_ticket_message RPC is unavailable; using the authorized server-side insert fallback.",
          rpcError.code,
        )
        const { data: insertedMessage, error: insertError } = await supabaseAdmin
          .from("ticket_messages")
          .insert({
            ticket_id: ticketId,
            sender_id: currentUserId,
            content: content.trim(),
            content_html: contentHtml || `<p>${content.trim()}</p>`,
            attachments: attachments || [],
            message_type: "message",
            is_internal: false,
            reply_to_message_id: replyToMessageId || null,
          })
          .select("id")
          .single()

        if (insertError) {
          console.error("Error inserting ticket message through the server fallback:", insertError)
          if (insertError.message.includes("ticket_resolution_confirmed")) {
            return {
              success: false,
              error: "La résolution de ce ticket a déjà été confirmée. Vous ne pouvez plus envoyer de message.",
            }
          }
          if (insertError.message.includes("ticket_closed")) {
            return { success: false, error: "Cette conversation est fermée. Vous ne pouvez plus envoyer de message." }
          }
          return {
            success: false,
            error: `Le message n’a pas pu être enregistré dans Supabase (${insertError.code || "erreur inconnue"}).`,
          }
        }
        messageId = insertedMessage.id
      } else {
        return {
          success: false,
          error: `Le message n’a pas pu être envoyé (${rpcError.code || "erreur inconnue"}).`,
        }
      }
    }
    if (!messageId) {
      console.error("Ticket message RPC returned no message identifier.")
      return { success: false, error: "Le message n’a pas été enregistré." }
    }

    // The first administrator reply moves an open ticket to "pending"; the expected-status
    // check in the transition makes this happen only once.
    let statusChange: { status: "pending"; emailSent: boolean } | undefined
    if (ticket.status === "open" && ticket.created_by !== currentUserId) {
      const { data: sender, error: senderError } = await supabaseAdmin
        .from("profiles")
        .select("role")
        .eq("id", currentUserId)
        .maybeSingle()
      if (senderError) {
        console.error("Error loading message sender role:", senderError)
      } else if (sender?.role === "admin") {
        const transition = { ticketId, expectedStatus: "open", newStatus: "pending", actorId: currentUserId }
        let { data: transitioned, error: transitionError } = await applyTicketTransition(transition)
        if (transitionError) {
          ;({ data: transitioned, error: transitionError } = await applyAdminTransitionDirect(transition))
        }
        if (transitionError) {
          console.error("Error moving ticket to pending after admin reply:", transitionError)
        } else if (transitioned) {
          const emailError = await notifyRequesterOfStatusChange({
            ticketId,
            ticket,
            oldStatus: "open",
            newStatus: "pending",
          })
          if (emailError) console.error("Pending status email failed:", emailError)
          statusChange = { status: "pending", emailSent: !emailError }
        }
      }
    }

    revalidatePath(`/dashboard/tickets/${ticketId}`)
    revalidatePath("/dashboard/tickets")
    return { success: true, messageId, statusChange }
    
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

type TicketStatusEmailEvent = "taken_over" | "resolved" | "closed" | "pending" | "status_changed"
type TicketStatusUpdateResult =
  | { success: true; data: unknown; notificationError?: string }
  | { success: false; error: string }

function escapeEmailHtml(value: string) {
  return value.replace(/[&<>"']/g, (character) =>
    ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[character] as string,
  )
}

// Used when the Supabase email function is not configured: sends through the app's SMTP settings.
async function sendTicketStatusEmailViaSmtp(input: {
  ticketNumber: string
  title: string
  recipient: string
  event: TicketStatusEmailEvent
  status: string
}): Promise<string | null> {
  const content = {
    pending: {
      subject: `Votre ticket ${input.ticketNumber} est en attente de traitement`,
      heading: "Votre ticket a été reçu par notre équipe",
      status: TICKET_STATUS_LABELS.pending,
    },
    status_changed: {
      subject: `Mise à jour du statut de votre ticket ${input.ticketNumber}`,
      heading: "Le statut de votre ticket a changé",
      status: input.status,
    },
    taken_over: {
      subject: `Votre ticket ${input.ticketNumber} a été pris en charge`,
      heading: "Votre ticket a été pris en charge",
      status: TICKET_STATUS_LABELS.in_progress,
    },
    resolved: {
      subject: `Le traitement de votre ticket ${input.ticketNumber} est terminé`,
      heading: "Votre problème a été traité",
      status: TICKET_STATUS_LABELS.resolved,
    },
    closed: {
      subject: `Confirmation de fermeture du ticket ${input.ticketNumber}`,
      heading: "Votre ticket est fermé",
      status: TICKET_STATUS_LABELS.closed,
    },
  }[input.event]
  const html = `<div style="font-family:Arial,sans-serif;line-height:1.6;color:#0f172a"><h2>${content.heading}</h2><p><strong>Ticket :</strong> ${escapeEmailHtml(input.ticketNumber)}</p><p><strong>Sujet :</strong> ${escapeEmailHtml(input.title)}</p><p><strong>Statut :</strong> ${content.status}</p></div>`

  try {
    const { sendEmail } = await import("@/lib/services/email-service")
    const result = await sendEmail({
      to: input.recipient,
      subject: content.subject,
      html,
      text: `${content.heading} — ${input.ticketNumber} : ${input.title}`,
    })
    return result.success ? null : "Le service email n’a pas confirmé l’envoi."
  } catch (error) {
    console.error("Ticket status SMTP email failed:", error instanceof Error ? error.message : "unknown error")
    return "La configuration SMTP est incomplète."
  }
}

// Emails the ticket requester after any status change; returns a user-facing error when it fails.
async function notifyRequesterOfStatusChange(input: {
  ticketId: string
  ticket: { created_by: string; title: string | null; ticket_number: string | null }
  oldStatus: string
  newStatus: string
}): Promise<string | null> {
  const { data: creator, error: creatorError } = await supabaseAdmin
    .from("profiles")
    .select("email")
    .eq("id", input.ticket.created_by)
    .maybeSingle()
  if (creatorError) {
    console.error("Error loading ticket creator email:", creatorError)
    return "Statut modifié, mais l’adresse email du demandeur n’a pas pu être vérifiée."
  }
  if (!creator?.email) return "Statut modifié, mais aucun email n’est enregistré pour le demandeur."

  const flow: readonly string[] = TICKET_STATUS_FLOW
  const movedBack = flow.indexOf(input.newStatus) < flow.indexOf(normalizeTicketStatus(input.oldStatus))
  const event: TicketStatusEmailEvent = movedBack
    ? "status_changed"
    : input.newStatus === "pending"
      ? "pending"
      : input.newStatus === "in_progress"
        ? "taken_over"
        : input.newStatus === "resolved"
          ? "resolved"
          : input.newStatus === "closed"
            ? "closed"
            : "status_changed"

  return sendTicketStatusEmail({
    ticketId: input.ticketId,
    ticketNumber: input.ticket.ticket_number || input.ticketId,
    title: input.ticket.title || "Ticket SAV",
    recipient: creator.email,
    event,
    status: input.newStatus,
  })
}

async function sendTicketStatusEmail(input: {
  ticketId: string
  ticketNumber: string
  title: string
  recipient: string
  event: TicketStatusEmailEvent
  status: string
}): Promise<string | null> {
  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL
  const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY
  const functionSecret = process.env.TICKET_STATUS_EMAIL_FUNCTION_SECRET
  const edgeEvents: TicketStatusEmailEvent[] = ["taken_over", "resolved", "closed"]
  if (!supabaseUrl || !anonKey || !functionSecret || !edgeEvents.includes(input.event)) {
    return sendTicketStatusEmailViaSmtp({
      ...input,
      status: (TICKET_STATUS_LABELS as Record<string, string>)[input.status] ?? input.status,
    })
  }

  try {
    const response = await fetch(
      `${supabaseUrl.replace(/\/$/, "")}/functions/v1/ticket-status-email`,
      {
        method: "POST",
        headers: {
          apikey: anonKey,
          "Content-Type": "application/json",
          "x-ticket-status-secret": functionSecret,
        },
        body: JSON.stringify(input),
        signal: AbortSignal.timeout(10000),
      },
    )
    const result = await response.json().catch(() => null)
    if (!response.ok || result?.success !== true) {
      return typeof result?.error === "string"
        ? result.error
        : "Le service email n’a pas confirmé l’envoi."
    }
    return null
  } catch (error) {
    console.error(
      "Ticket status email request failed:",
      error instanceof Error ? error.message : "unknown error",
    )
    return "Le service email est indisponible. Le statut du ticket a bien été modifié."
  }
}

// The database function updates the status and appends its immutable audit event atomically.
async function applyTicketTransition(input: {
  ticketId: string
  expectedStatus: string
  newStatus: string
  actorId: string
  resolutionNotes?: string | null
}) {
  const { data, error } = await supabaseAdmin.rpc("transition_ticket_with_history", {
    p_ticket_id: input.ticketId,
    p_expected_status: input.expectedStatus,
    p_new_status: input.newStatus,
    p_actor_id: input.actorId,
    p_resolution_notes: input.resolutionNotes?.trim() || null,
  })

  return { data: data?.[0] ?? null, error }
}

// Fallback for administrators when the database function predates 24_admin_ticket_status_steps.sql:
// same update and audit log, guarded by the expected status.
async function applyAdminTransitionDirect(input: {
  ticketId: string
  expectedStatus: string
  newStatus: string
  actorId: string
}) {
  const { data: actor, error: actorError } = await supabaseAdmin
    .from("profiles")
    .select("id, email, full_name, role")
    .eq("id", input.actorId)
    .maybeSingle()
  if (actorError || actor?.role !== "admin") {
    return { data: null, error: actorError ?? { message: "Not an admin", details: "", hint: "", code: "42501", name: "PostgrestError" } }
  }

  const changedAt = new Date().toISOString()
  const { data, error } = await supabaseAdmin
    .from("tickets")
    .update({
      status: input.newStatus,
      updated_at: changedAt,
      ...(input.newStatus === "resolved" ? { resolved_at: changedAt } : {}),
      ...(input.newStatus === "closed" ? { closed_at: changedAt } : {}),
    })
    .eq("id", input.ticketId)
    .eq("status", input.expectedStatus)
    .select()
    .maybeSingle()
  if (error || !data) return { data: null, error }

  const { error: logError } = await supabaseAdmin.from("logs").insert({
    action: "ticket_status_transition",
    entity_type: "ticket",
    entity_id: input.ticketId,
    user_id: actor.id,
    user_email: actor.email,
    user_role: actor.role,
    changes: { status: { old: input.expectedStatus, new: input.newStatus } },
    description: "Ticket status changed",
    category: "tickets",
    metadata: { actor_name: actor.full_name || actor.email },
    created_at: changedAt,
  })
  if (logError) console.error("Error recording ticket status history:", logError)
  return { data, error: null }
}

export async function updateTicketStatus(
  ticketId: string,
  newStatus: string,
  resolutionNotes?: string,
): Promise<TicketStatusUpdateResult> {
  return performTicketStatusUpdate(ticketId, newStatus, resolutionNotes, false)
}

// Used by the tracking bar: an administrator can select any step directly.
export async function setTicketStatusFromStep(
  ticketId: string,
  step: string,
): Promise<TicketStatusUpdateResult> {
  const newStatus = getTicketStatusForStep(step)
  // "En attente de traitement" is only set automatically by the first admin reply.
  if (!newStatus || newStatus === "pending" || newStatus === "closed") {
    return { success: false, error: "Statut de ticket invalide." }
  }
  return performTicketStatusUpdate(ticketId, newStatus, undefined, true)
}

async function performTicketStatusUpdate(
  ticketId: string,
  newStatus: string,
  resolutionNotes: string | undefined,
  allowAdminAnyStep: boolean,
): Promise<TicketStatusUpdateResult> {
  try {
    const currentUserId = await getCurrentUserId()
    if (!currentUserId) {
      return { success: false, error: "Authentification requise." }
    }
    if (!ticketId || !isTicketStatus(newStatus)) {
      return { success: false, error: "Statut de ticket invalide." }
    }

    const [{ data: actor, error: actorError }, { data: currentTicket, error: ticketError }] =
      await Promise.all([
        supabaseAdmin
          .from("profiles")
          .select("id, role")
          .eq("id", currentUserId)
          .maybeSingle(),
        supabaseAdmin
          .from("tickets")
          .select("id, status, created_by, title, ticket_number")
          .eq("id", ticketId)
          .maybeSingle(),
      ])

    if (actorError || !actor) {
      console.error("Error loading ticket status actor:", actorError)
      return { success: false, error: "Impossible de vérifier vos autorisations." }
    }
    if (ticketError) {
      console.error("Error loading ticket for status update:", ticketError)
      return { success: false, error: "Impossible de charger le ticket." }
    }
    if (!currentTicket) {
      return { success: false, error: "Ticket introuvable." }
    }
    const isCreator = currentTicket.created_by === currentUserId
    const allowed = allowAdminAnyStep
      ? canAdminSetTicketStatus(currentTicket.status, newStatus, actor.role)
      : canTransitionTicket(currentTicket.status, newStatus, actor.role, isCreator)
    if (!allowed) {
      return { success: false, error: "Cette transition de statut n’est pas autorisée." }
    }

    let { data: updatedTicket, error: updateError } = await applyTicketTransition({
      ticketId,
      expectedStatus: currentTicket.status,
      newStatus,
      actorId: currentUserId,
      resolutionNotes,
    })
    if (updateError && allowAdminAnyStep) {
      ;({ data: updatedTicket, error: updateError } = await applyAdminTransitionDirect({
        ticketId,
        expectedStatus: currentTicket.status,
        newStatus,
        actorId: currentUserId,
      }))
    }

    if (updateError) {
      console.error("Error updating ticket status:", updateError)
      return { success: false, error: "La mise à jour du statut a échoué." }
    }
    if (!updatedTicket) {
      return {
        success: false,
        error: "Le ticket a été modifié entre-temps. Actualisez la conversation.",
      }
    }

    revalidatePath(`/dashboard/tickets/${ticketId}`)
    revalidatePath("/dashboard/tickets")

    const notificationError = await notifyRequesterOfStatusChange({
      ticketId,
      ticket: currentTicket,
      oldStatus: currentTicket.status,
      newStatus,
    })
    if (notificationError) {
      return { success: true, data: updatedTicket, notificationError }
    }
    return { success: true, data: updatedTicket }
  } catch (error) {
    console.error("Error updating ticket status:", error)
    return { success: false, error: "La mise à jour du statut a échoué." }
  }
}

type WorkTicketStatusUpdateResult =
  | { success: true; status: TicketStatus; notificationError?: string }
  | { success: false; error: string }

export async function transitionWorkTicketStatus(
  ticketId: string,
  expectedStatus: string,
): Promise<WorkTicketStatusUpdateResult> {
  try {
    const currentUserId = await getCurrentUserId()
    if (!currentUserId) {
      return { success: false, error: "Authentification requise." }
    }
    if (!ticketId || !isWorkTicketStatus(expectedStatus)) {
      return { success: false, error: "Statut de ticket invalide." }
    }

    const { data: actor, error: actorError } = await supabaseAdmin
      .from("profiles")
      .select("role")
      .eq("id", currentUserId)
      .maybeSingle()
    if (actorError) {
      console.error("Error verifying ticket status permissions:", actorError)
      return { success: false, error: "Impossible de vérifier vos autorisations." }
    }
    if (actor?.role !== "admin") {
      return { success: false, error: "Seul un administrateur peut modifier ce statut." }
    }

    const { data: ticket, error: ticketError } = await supabaseAdmin
      .from("tickets")
      .select("status, created_by, title, ticket_number")
      .eq("id", ticketId)
      .maybeSingle()
    if (ticketError) {
      console.error("Error loading ticket for status transition:", ticketError)
      return { success: false, error: "Impossible de charger le ticket." }
    }
    if (!ticket) {
      return { success: false, error: "Ticket introuvable." }
    }
    if (ticket.status !== expectedStatus) {
      return {
        success: false,
        error: "Le statut du ticket a changé. Actualisez la conversation.",
      }
    }

    const nextStatus = getNextWorkTicketStatus(expectedStatus)
    if (!nextStatus) {
      return { success: false, error: "Ce ticket a déjà atteint son statut final." }
    }

    const { data: updatedTicket, error: updateError } = await applyTicketTransition({
      ticketId,
      expectedStatus: ticket.status,
      newStatus: nextStatus,
      actorId: currentUserId,
    })

    if (updateError) {
      console.error("Error transitioning ticket status:", updateError)
      return { success: false, error: "La mise à jour du statut a échoué." }
    }
    if (!updatedTicket) {
      return {
        success: false,
        error: "Le ticket a été modifié entre-temps. Actualisez la conversation.",
      }
    }

    revalidatePath(`/dashboard/tickets/${ticketId}`)
    revalidatePath("/dashboard/tickets")

    const notificationError = await notifyRequesterOfStatusChange({
      ticketId,
      ticket,
      oldStatus: ticket.status,
      newStatus: nextStatus,
    })
    return {
      success: true,
      status: nextStatus,
      ...(notificationError ? { notificationError } : {}),
    }
  } catch (error) {
    console.error("Error transitioning ticket status:", error)
    return { success: false, error: "La mise à jour du statut a échoué." }
  }
}

type TicketResolutionConfirmationResult =
  | { success: true; confirmedAt: string; notificationError?: string; warning?: string }
  | { success: false; error: string }

type TicketResolutionConfirmation = {
  confirmed_at: string
  already_confirmed: boolean
  warning?: string
}

async function confirmTicketResolutionWithExistingTransition(input: {
  ticketId: string
  actorId: string
  ticketStatus: string
  closedAt: string | null
  title: string | null
  ticketNumber: string
  ownerName: string
  ownerEmail: string | null
  ownerRole: string | null
}): Promise<
  | { success: true; confirmation: TicketResolutionConfirmation }
  | { success: false; error: string }
> {
  const { data: existingConfirmation, error: existingError } =
    await getTicketResolutionConfirmation(input.ticketId)
  if (existingError) {
    console.error("Error checking existing ticket resolution confirmation:", existingError)
    return { success: false, error: "Impossible de vérifier la confirmation du ticket." }
  }
  if (input.ticketStatus !== "resolved" && input.ticketStatus !== "closed") {
    return { success: false, error: "Ce ticket ne peut pas être validé dans son état actuel." }
  }

  let closedAt = input.closedAt
  if (input.ticketStatus === "resolved") {
    const { data: closedTicket, error: closeError } = await applyTicketTransition({
      ticketId: input.ticketId,
      expectedStatus: "resolved",
      newStatus: "closed",
      actorId: input.actorId,
    })
    let directClosed: { closed_at: string | null } | null = null
    if (closeError) {
      console.error("Error closing ticket after resolution confirmation, using direct update:", closeError)
      // Owner already verified by the caller; guarded by the expected status.
      const closedAtNow = new Date().toISOString()
      const { data: updated, error: updateError } = await supabaseAdmin
        .from("tickets")
        .update({ status: "closed", closed_at: closedAtNow, updated_at: closedAtNow })
        .eq("id", input.ticketId)
        .eq("status", "resolved")
        .select("closed_at")
        .maybeSingle()
      if (updateError) {
        console.error("Direct ticket close failed:", updateError)
        return {
          success: false,
          error: `La confirmation de résolution a échoué (${updateError.message}).`,
        }
      }
      directClosed = updated ?? null
    }

    if (directClosed) {
      closedAt = directClosed.closed_at
    } else if (closedTicket) {
      closedAt = closedTicket.closed_at
    } else {
      const { data: currentTicket, error: currentTicketError } = await supabaseAdmin
        .from("tickets")
        .select("status, closed_at")
        .eq("id", input.ticketId)
        .maybeSingle()
      if (currentTicketError) {
        console.error("Error verifying ticket resolution state:", currentTicketError)
        return { success: false, error: "Impossible de vérifier le statut après validation." }
      }
      if (currentTicket?.status !== "closed") {
        return { success: false, error: "Le ticket a changé entre-temps. Actualisez la conversation." }
      }
      closedAt = currentTicket.closed_at
    }
  }

  if (existingConfirmation) {
    return {
      success: true,
      confirmation: {
        confirmed_at: existingConfirmation.created_at,
        already_confirmed: true,
      },
    }
  }

  const { data: confirmation, error: insertError } = await supabaseAdmin
    .from("logs")
    .insert({
      action: "ticket_resolution_confirmed",
      entity_type: "ticket",
      entity_id: input.ticketId,
      user_id: input.actorId,
      user_email: input.ownerEmail,
      user_role: input.ownerRole,
      description: `Résolution confirmée par ${input.ownerName} pour le ticket ${input.ticketNumber}`,
      category: "tickets",
      metadata: {
        ticket_id: input.ticketId,
        ticket_number: input.ticketNumber,
        title: input.title,
      },
    })
    .select("created_at")
    .maybeSingle()

  if (insertError?.code === "23505") {
    const { data: duplicateConfirmation, error: duplicateError } =
      await getTicketResolutionConfirmation(input.ticketId)
    if (duplicateError || !duplicateConfirmation) {
      console.error("Error loading duplicate resolution confirmation:", duplicateError)
      return { success: false, error: "La confirmation est déjà en cours. Actualisez la conversation." }
    }
    return {
      success: true,
      confirmation: {
        confirmed_at: duplicateConfirmation.created_at,
        already_confirmed: true,
      },
    }
  }
  if (insertError || !confirmation?.created_at) {
    console.error("Error recording ticket resolution confirmation:", insertError)
    return {
      success: true,
      confirmation: {
        confirmed_at: closedAt ?? new Date().toISOString(),
        already_confirmed: true,
        warning: "Le ticket est validé, mais son événement de confirmation n’a pas pu être enregistré.",
      },
    }
  }

  return {
    success: true,
    confirmation: {
      confirmed_at: confirmation.created_at,
      already_confirmed: false,
    },
  }
}

export async function confirmTicketResolution(
  ticketId: string,
): Promise<TicketResolutionConfirmationResult> {
  try {
    const currentUserId = await getCurrentUserId()
    if (!currentUserId) {
      return { success: false, error: "Authentification requise." }
    }
    if (!ticketId) {
      return { success: false, error: "Ticket invalide." }
    }

    const { data: ticket, error: ticketError } = await supabaseAdmin
      .from("tickets")
      .select("status, closed_at, created_by, title, ticket_number")
      .eq("id", ticketId)
      .maybeSingle()

    if (ticketError) {
      console.error("Error loading ticket for resolution confirmation:", ticketError)
      return { success: false, error: "Impossible de charger le ticket." }
    }
    if (!ticket) {
      return { success: false, error: "Ticket introuvable." }
    }
    if (ticket.created_by !== currentUserId) {
      return { success: false, error: "Seul le propriétaire du ticket peut valider sa résolution." }
    }
    const { data: owner, error: ownerError } = await supabaseAdmin
      .from("profiles")
      .select("full_name, email, role")
      .eq("id", currentUserId)
      .maybeSingle()
    if (ownerError || !owner) {
      console.error("Error loading ticket owner for resolution confirmation:", ownerError)
      return { success: false, error: "Impossible de charger votre profil." }
    }

    const ticketNumber = (
      ticket.ticket_number || `TKT-${ticketId.slice(0, 8).toUpperCase()}`
    ).replace(/^#/, "")
    const ownerName = owner.full_name || owner.email || "Utilisateur"
    const { data: confirmationRows, error: confirmationError } = await supabaseAdmin.rpc(
      "confirm_ticket_resolution_with_history",
      { p_ticket_id: ticketId, p_actor_id: currentUserId },
    )
    let confirmation: TicketResolutionConfirmation | null = confirmationRows?.[0] ?? null
    if (confirmationError) {
      console.error("Error confirming ticket resolution in the database:", confirmationError)
      const fallback = await confirmTicketResolutionWithExistingTransition({
        ticketId,
        actorId: currentUserId,
        ticketStatus: ticket.status,
        closedAt: ticket.closed_at,
        title: ticket.title,
        ticketNumber,
        ownerName,
        ownerEmail: owner.email,
        ownerRole: owner.role,
      })
      if (!fallback.success) return fallback
      confirmation = fallback.confirmation
    }
    if (!confirmation?.confirmed_at) {
      return {
        success: false,
        error: "La validation du ticket n’a pas été enregistrée.",
      }
    }

    let notificationError: string | undefined
    try {
      if (confirmation.already_confirmed) {
        revalidatePath(`/dashboard/tickets/${ticketId}`)
        revalidatePath("/dashboard/tickets")
        revalidatePath("/dashboard")
        return {
          success: true,
          confirmedAt: confirmation.confirmed_at,
          ...(confirmation.warning ? { warning: confirmation.warning } : {}),
        }
      }

      const [{ getAdminEmails, sendEmailToRecipients }, { getTicketResolutionConfirmedAdminEmail }] =
        await Promise.all([
          import("@/lib/services/email-service"),
          import("@/lib/services/email-templates"),
        ])
      const adminEmails = await getAdminEmails()
      if (adminEmails.length === 0) {
        notificationError = "Aucun email administrateur n’est configuré."
      } else {
        const subject = `Confirmation de résolution du ticket #${ticketNumber}`
        const html = getTicketResolutionConfirmedAdminEmail({
          ticketNumber: `#${ticketNumber}`,
          title: ticket.title || "Sans titre",
          ownerName,
          confirmedAt: confirmation.confirmed_at,
          ticketId,
        })
        const results = await sendEmailToRecipients(adminEmails, subject, html)
        const failedCount = results.filter((result) => !result.success).length
        if (failedCount > 0) {
          notificationError = `L’email n’a pas pu être envoyé à ${failedCount} administrateur(s).`
          console.error(
            "Ticket resolution confirmation email delivery failed for recipient count:",
            failedCount,
          )
        }
      }
    } catch (emailError) {
      console.error("Error sending ticket resolution confirmation email:", emailError)
      notificationError = "L’email de confirmation n’a pas pu être envoyé."
    }

    revalidatePath(`/dashboard/tickets/${ticketId}`)
    revalidatePath("/dashboard/tickets")
    revalidatePath("/dashboard")

    return {
      success: true,
      confirmedAt: confirmation.confirmed_at,
      ...(notificationError ? { notificationError } : {}),
      ...(confirmation.warning ? { warning: confirmation.warning } : {}),
    }
  } catch (error) {
    console.error("Error confirming ticket resolution:", error)
    return { success: false, error: "La confirmation de la résolution a échoué." }
  }
}

export async function resolveTicket(ticketId: string, resolutionNotes?: string) {
  return updateTicketStatus(ticketId, "resolved", resolutionNotes)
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

async function getTicketAdminActor(): Promise<
  { userId: string; error: null } | { userId: null; error: string }
> {
  const userId = await getCurrentUserId()
  if (!userId) return { userId: null, error: "Authentification requise." }

  const { data: profile, error } = await supabaseAdmin
    .from("profiles")
    .select("id, role")
    .eq("id", userId)
    .maybeSingle()
  if (error) {
    console.error("Error verifying participant management permissions:", error)
    return { userId: null, error: "Impossible de vérifier vos autorisations." }
  }
  if (profile?.role !== "admin") {
    return { userId: null, error: "Seul un administrateur peut gérer les participants." }
  }
  return { userId: profile.id, error: null }
}

export async function addTicketParticipant(
  ticketId: string,
  type: 'user' | 'department' | 'subsidiary',
  value: string
) {
  try {
    const actor = await getTicketAdminActor()
    if (!actor.userId) return { success: false, error: actor.error }
    if (!ticketId || !value.trim() || !['user', 'department', 'subsidiary'].includes(type)) {
      return { success: false, error: "Participant ou ticket invalide." }
    }

    const { data: ticket, error: ticketError } = await supabaseAdmin
      .from('tickets')
      .select('created_by')
      .eq('id', ticketId)
      .maybeSingle()
    if (ticketError) {
      console.error('Error loading ticket for participant addition:', ticketError)
      return { success: false, error: "Impossible de charger le ticket." }
    }
    if (!ticket) return { success: false, error: "Ticket introuvable." }
    if (type === 'user' && value === ticket.created_by) return { success: true }

    const { data: changed, error: participantError } = await supabaseAdmin.rpc(
      'manage_ticket_participant',
      {
        p_ticket_id: ticketId,
        p_type: type,
        p_value: value,
        p_actor_id: actor.userId,
        p_operation: 'add',
      },
    )
    if (participantError || changed !== true) {
      console.error('Error adding ticket participant:', participantError)
      return { success: false, error: "L’ajout du participant a échoué." }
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
          
          const { data: addedByProfile } = await supabaseAdmin
            .from('profiles')
            .select('full_name')
            .eq('id', actor.userId)
            .maybeSingle()
          const addedByName = addedByProfile?.full_name || 'Administrateur'
          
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
    console.error('Error in addTicketParticipant:', error)
    return { success: false, error: 'L’ajout du participant a échoué.' }
  }
}

// Remove participant from ticket
export async function removeTicketParticipant(
  ticketId: string,
  type: 'user' | 'department' | 'subsidiary',
  value: string
) {
  try {
    const actor = await getTicketAdminActor()
    if (!actor.userId) return { success: false, error: actor.error }
    if (!ticketId || !value.trim() || !['user', 'department', 'subsidiary'].includes(type)) {
      return { success: false, error: "Participant ou ticket invalide." }
    }

    const { data: changed, error } = await supabaseAdmin.rpc('manage_ticket_participant', {
      p_ticket_id: ticketId,
      p_type: type,
      p_value: value,
      p_actor_id: actor.userId,
      p_operation: 'remove',
    })
    if (error || changed !== true) {
      console.error('Error removing ticket participant:', error)
      return {
        success: false,
        error: error?.message.includes('creator')
          ? "Le créateur du ticket ne peut pas être retiré."
          : "La suppression du participant a échoué.",
      }
    }

    revalidatePath('/dashboard/tickets')
    revalidatePath(`/dashboard/tickets/${ticketId}`)
    return { success: true }
  } catch (error) {
    console.error('Error in removeTicketParticipant:', error)
    return { success: false, error: 'La suppression du participant a échoué.' }
  }
}

// Get participant details for a ticket
export async function getTicketParticipantDetails(ticketId: string) {
  try {
    const userId = await getCurrentUserId()
    if (!userId || !ticketId) return []

    const [{ data: actor, error: actorError }, { data: hasAccess, error: accessError }] =
      await Promise.all([
        supabaseAdmin.from('profiles').select('role').eq('id', userId).maybeSingle(),
        supabaseAdmin.rpc('can_user_access_ticket_simple', {
          p_ticket_id: ticketId,
          p_user_id: userId,
        }),
      ])
    if (actorError || accessError) {
      console.error('Error checking participant list access:', actorError || accessError)
      return []
    }
    if (actor?.role !== 'admin' && !hasAccess) return []
    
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
              console.warn('⚠️ Could not fetch user details for:', participant.value, userFetchError)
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
    const actor = await getTicketAdminActor()
    if (!actor.userId || query.trim().length < 3) return []

    const safeLimit = Math.min(Math.max(Math.floor(limit) || 10, 1), 25)
    const safeQuery = query.trim().slice(0, 100).replace(/[,%()]/g, ' ')
    if (safeQuery.length < 3) return []

    const { data, error } = await supabaseAdmin
      .from('profiles')
      .select('id, full_name, email, avatar_url, role, department, subsidiary')
      .or(`full_name.ilike.%${safeQuery}%,email.ilike.%${safeQuery}%`)
      .eq('is_active', true)
      .limit(safeLimit)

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
    const actor = await getTicketAdminActor()
    if (!actor.userId) return { departments: [], subsidiaries: [] }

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
  if (error) {
    console.error('Error fetching ticket categories:', error)
    return null
  }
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