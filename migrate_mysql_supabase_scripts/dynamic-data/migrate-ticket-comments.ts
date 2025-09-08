/**
 * TICKET COMMENTS MIGRATION SCRIPT
 * 
 * Migrates comments from MySQL to Supabase ticket_messages table.
 * This should be run AFTER tickets migration is complete.
 * 
 * Maps MySQL comments table to Supabase ticket_messages:
 * - comment.ticket_id -> find ticket by old_id
 * - comment.user_id -> find user by old_id  
 * - comment.message -> message content
 * 
 * Test mode: Migrates only comments for first 5 tickets for testing
 */

import { createMySQLConnection, createSupabaseClient } from '../utils/database-connections'
import type { Connection } from 'mysql2/promise'

interface MySQLComment {
  id: number
  ticket_id: number
  user_id: number
  message: string
  created_at: string
  updated_at: string
}

interface TicketMapping {
  old_id: number
  id: string
}

interface ProfileMapping {
  old_id: number
  id: string
}

export async function migrateTicketComments(testMode = true, limit = 5) {
  const mysqlConn = await createMySQLConnection()
  const supabase = createSupabaseClient()

  try {
    console.log(`💬 Starting ticket comments migration (${testMode ? `Test mode - comments for ${limit} tickets` : 'Full migration'})...`)

    // Step 1: Get migrated tickets to know which comments to migrate
    const { data: migratedTickets, error: ticketsError } = await supabase
      .from('tickets')
      .select('id, old_id')
      .not('old_id', 'is', null)
      .order('created_at', { ascending: false })

    if (ticketsError) {
      throw new Error(`Failed to fetch migrated tickets: ${ticketsError.message}`)
    }

    if (!migratedTickets || migratedTickets.length === 0) {
      console.log('ℹ️ No migrated tickets found. Please run ticket migration first.')
      return
    }

    // Create ticket mapping
    const ticketMap = new Map<number, string>()
    migratedTickets.forEach((ticket: TicketMapping) => {
      ticketMap.set(ticket.old_id, ticket.id)
    })

    console.log(`🎫 Found ${migratedTickets.length} migrated tickets`)

    // Step 2: Get comments for these tickets
    const ticketOldIds = testMode 
      ? migratedTickets.slice(0, limit).map(t => t.old_id)
      : migratedTickets.map(t => t.old_id)

    if (ticketOldIds.length === 0) {
      console.log('ℹ️ No ticket IDs to query for comments')
      return
    }

    const placeholders = ticketOldIds.map(() => '?').join(',')
    const commentsQuery = `
      SELECT id, ticket_id, user_id, message, created_at, updated_at 
      FROM comments 
      WHERE ticket_id IN (${placeholders})
      ORDER BY created_at ASC
    `

    const [mysqlComments] = await mysqlConn.execute(commentsQuery, ticketOldIds) as [MySQLComment[], any]
    
    console.log(`📊 Found ${mysqlComments.length} comments to migrate`)

    if (mysqlComments.length === 0) {
      console.log('ℹ️ No comments found to migrate')
      return
    }

    // Step 3: Get profile mappings
    const { data: profiles, error: profilesError } = await supabase
      .from('profiles')
      .select('id, old_id')

    if (profilesError) {
      throw new Error(`Failed to fetch profiles: ${profilesError.message}`)
    }

    const profileMap = new Map<number, string>()
    profiles?.forEach((profile: ProfileMapping) => {
      if (profile.old_id) {
        profileMap.set(profile.old_id, profile.id)
      }
    })

    console.log(`👥 Loaded ${profileMap.size} profile mappings`)

    // Step 4: Migrate each comment
    let successCount = 0
    let errorCount = 0

    for (const mysqlComment of mysqlComments) {
      try {
        await migrateComment(mysqlComment, supabase, ticketMap, profileMap)
        successCount++
        
        const commentPreview = mysqlComment.message.length > 50 
          ? mysqlComment.message.substring(0, 50) + '...'
          : mysqlComment.message
        
        console.log(`✅ Migrated comment ${mysqlComment.id} for ticket ${mysqlComment.ticket_id}: "${commentPreview}"`)
      } catch (error) {
        errorCount++
        console.error(`❌ Failed to migrate comment ${mysqlComment.id}:`, error)
      }
    }

    console.log(`\n🎯 Comments migration completed:`)
    console.log(`   ✅ Success: ${successCount}`)
    console.log(`   ❌ Errors: ${errorCount}`)
    console.log(`   📊 Total: ${mysqlComments.length}`)

  } catch (error) {
    console.error('💥 Comments migration failed:', error)
    throw error
  } finally {
    await mysqlConn.end()
  }
}

async function migrateComment(
  mysqlComment: MySQLComment,
  supabase: any,
  ticketMap: Map<number, string>,
  profileMap: Map<number, string>
) {
  // Step 1: Find ticket UUID
  const ticketId = ticketMap.get(mysqlComment.ticket_id)
  if (!ticketId) {
    throw new Error(`Ticket not found for ticket_id: ${mysqlComment.ticket_id}`)
  }

  // Step 2: Find sender profile
  const senderId = profileMap.get(mysqlComment.user_id)
  if (!senderId) {
    throw new Error(`Profile not found for user_id: ${mysqlComment.user_id}`)
  }

  // Step 3: Create message data
  const messageData = {
    ticket_id: ticketId,
    sender_id: senderId,
    content: mysqlComment.message.trim(),
    content_html: null,
    message_type: 'message',
    is_internal: false,
    attachments: [],
    reply_to_message_id: null,
    metadata: {
      migrated_from_comment: true,
      original_comment_id: mysqlComment.id,
      original_ticket_id: mysqlComment.ticket_id
    },
    created_at: mysqlComment.created_at,
    updated_at: mysqlComment.updated_at
  }

  // Step 4: Insert message
  const { error: messageError } = await supabase
    .from('ticket_messages')
    .insert(messageData)

  if (messageError) {
    throw new Error(`Failed to insert message: ${messageError.message}`)
  }
}

// Export for use in other scripts
export default migrateTicketComments

// Run if called directly
if (require.main === module) {
  // Check command line arguments for full migration
  const isFullMode = process.argv.includes('--full')
  const testMode = !isFullMode
  const limit = isFullMode ? 0 : 5
  
  migrateTicketComments(testMode, limit)
    .then(() => {
      console.log(isFullMode ? '✅ Full comments migration completed!' : '✅ Test comments migration completed!')
      process.exit(0)
    })
    .catch((error) => {
      console.error('❌ Comments migration failed:', error)
      process.exit(1)
    })
}
