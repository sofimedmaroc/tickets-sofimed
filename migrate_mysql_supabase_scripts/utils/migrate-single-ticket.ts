/**
 * MIGRATE SINGLE TICKET
 * 
 * Migrates a specific ticket by ID for testing purposes.
 * This allows testing with one specific ticket before doing bulk migration.
 */

import { createMySQLConnection, createSupabaseClient } from './database-connections'

interface MySQLTicket {
  id: number
  user_id: number
  title: string
  description: string
  priority: string
  status: string
  agent_id: number | null
  created_at: string
  updated_at: string
  id_societe: number | null
}

interface MySQLComment {
  id: number
  ticket_id: number
  user_id: number
  message: string
  created_at: string
  updated_at: string
}

export async function migrateSingleTicket(ticketId: number) {
  const mysqlConn = await createMySQLConnection()
  const supabase = createSupabaseClient()

  try {
    console.log(`🎫 Starting migration for ticket ID ${ticketId}...`)

    // Step 1: Get the specific ticket from MySQL
    const [ticketRows] = await mysqlConn.execute(`
      SELECT * FROM tickets WHERE id = ?
    `, [ticketId]) as [MySQLTicket[], any]

    if (ticketRows.length === 0) {
      console.log(`❌ Ticket ID ${ticketId} not found in MySQL`)
      return
    }

    const mysqlTicket = ticketRows[0]
    console.log(`📋 Found ticket: "${mysqlTicket.title}"`)

    // Step 2: Get comments for this ticket
    const [commentRows] = await mysqlConn.execute(`
      SELECT * FROM comments WHERE ticket_id = ? ORDER BY created_at ASC
    `, [ticketId]) as [MySQLComment[], any]

    console.log(`💬 Found ${commentRows.length} comments for this ticket`)

    // Step 3: Get profile mappings
    const userIds = [mysqlTicket.user_id, mysqlTicket.agent_id, ...commentRows.map(c => c.user_id)]
      .filter(Boolean)
      .filter((value, index, self) => self.indexOf(value) === index) // Remove duplicates

    const { data: profiles, error: profilesError } = await supabase
      .from('profiles')
      .select('id, old_id, department')

    if (profilesError) {
      throw new Error(`Failed to fetch profiles: ${profilesError.message}`)
    }

    const profileMap = new Map<number, any>()
    profiles?.forEach(profile => {
      if (profile.old_id) {
        profileMap.set(profile.old_id, profile)
      }
    })

    // Step 4: Get subsidiary mapping if needed
    let subsidiaryName = 'Unknown'
    if (mysqlTicket.id_societe) {
      const { data: subsidiaries } = await supabase
        .from('subsidiaries')
        .select('name, old_id')
        .eq('old_id', mysqlTicket.id_societe)

      if (subsidiaries && subsidiaries.length > 0) {
        subsidiaryName = subsidiaries[0].name
      }
    }

    // Step 5: Validate all required mappings exist
    const creatorProfile = profileMap.get(mysqlTicket.user_id)
    if (!creatorProfile) {
      throw new Error(`Creator profile not found for user_id: ${mysqlTicket.user_id}`)
    }

    const agentProfile = mysqlTicket.agent_id ? profileMap.get(mysqlTicket.agent_id) : null

    // Check all comment user mappings
    for (const comment of commentRows) {
      if (!profileMap.get(comment.user_id)) {
        throw new Error(`Profile not found for comment user_id: ${comment.user_id}`)
      }
    }

    // Step 6: Check if ticket already migrated
    const { data: existingTicket } = await supabase
      .from('tickets')
      .select('id')
      .eq('old_id', ticketId)
      .single()

    if (existingTicket) {
      console.log(`⚠️  Ticket ${ticketId} already migrated as ${existingTicket.id}`)
      console.log(`   Use the debug script to see current state`)
      return
    }

    // Step 7: Build participants array
    const participants = [
      {
        type: "user",
        value: creatorProfile.id,
        added_at: mysqlTicket.created_at,
        is_creator: true
      }
    ]

    // Add agent if exists and different from creator
    if (agentProfile && agentProfile.id !== creatorProfile.id) {
      participants.push({
        type: "user",
        value: agentProfile.id,
        added_at: mysqlTicket.created_at,
        is_creator: false
      })
    }

    // Step 8: Map status and priority values
    const statusMap: Record<string, string> = {
      'open': 'open',
      'closed': 'closed',
      'in_progress': 'in_progress',
      'pending': 'pending',
      'resolved': 'resolved',
      'cancelled': 'cancelled'
    }

    const priorityMap: Record<string, string> = {
      'low': 'low',
      'medium': 'medium',
      'high': 'high',
      'urgent': 'urgent'
    }

    const mappedStatus = statusMap[mysqlTicket.status] || 'open'
    const mappedPriority = priorityMap[mysqlTicket.priority] || 'medium'

    // Step 9: Create ticket data
    const ticketData = {
      old_id: mysqlTicket.id,
      title: mysqlTicket.title.trim(),
      description: mysqlTicket.title.trim(), // Required by DB, real content goes to first message
      created_by: creatorProfile.id,
      assigned_to: null, // Don't use this - use participants instead
      participants: participants,
      subsidiary: subsidiaryName,
      department: creatorProfile.department || 'Support IT',
      category: 'Support IT', // Default category
      priority: mappedPriority,
      status: mappedStatus,
      ticket_type: 'request',
      created_at: mysqlTicket.created_at,
      updated_at: mysqlTicket.updated_at
    }

    console.log(`🔄 Creating ticket in Supabase...`)

    // Step 10: Insert ticket
    const { data: insertedTicket, error: ticketError } = await supabase
      .from('tickets')
      .insert(ticketData)
      .select()
      .single()

    if (ticketError) {
      throw new Error(`Failed to insert ticket: ${ticketError.message}`)
    }

    console.log(`✅ Created ticket: ${insertedTicket.id}`)
    console.log(`   Title: "${insertedTicket.title}"`)
    console.log(`   Participants: ${participants.length} users`)

    // Step 11: Create first message from description
    const firstMessageData = {
      ticket_id: insertedTicket.id,
      sender_id: creatorProfile.id,
      content: mysqlTicket.description.trim(),
      content_html: null,
      message_type: 'message',
      is_internal: false,
      attachments: [],
      reply_to_message_id: null,
      metadata: {
        migrated_from_description: true,
        original_ticket_id: mysqlTicket.id
      },
      created_at: mysqlTicket.created_at,
      updated_at: mysqlTicket.created_at
    }

    const { error: messageError } = await supabase
      .from('ticket_messages')
      .insert(firstMessageData)

    if (messageError) {
      throw new Error(`Failed to insert first message: ${messageError.message}`)
    }

    console.log(`✅ Created first message from ticket description`)

    // Step 12: Migrate comments as messages
    let messageCount = 1 // Already created first message
    for (const comment of commentRows) {
      const senderProfile = profileMap.get(comment.user_id)
      
      const commentMessageData = {
        ticket_id: insertedTicket.id,
        sender_id: senderProfile.id,
        content: comment.message.trim(),
        content_html: null,
        message_type: 'message',
        is_internal: false,
        attachments: [],
        reply_to_message_id: null,
        metadata: {
          migrated_from_comment: true,
          original_comment_id: comment.id,
          original_ticket_id: mysqlTicket.id
        },
        created_at: comment.created_at,
        updated_at: comment.updated_at
      }

      const { error: commentError } = await supabase
        .from('ticket_messages')
        .insert(commentMessageData)

      if (commentError) {
        console.error(`❌ Failed to insert comment ${comment.id}:`, commentError.message)
      } else {
        messageCount++
        console.log(`✅ Created message from comment ${comment.id}`)
      }
    }

    console.log(`\n🎯 Migration completed successfully!`)
    console.log(`   Ticket ID: ${mysqlTicket.id} → ${insertedTicket.id}`)
    console.log(`   Messages: ${messageCount} total`)
    console.log(`   Participants: ${participants.length} users`)
    console.log(`   Status: ${mappedStatus}`)
    console.log(`   Priority: ${mappedPriority}`)

  } catch (error) {
    console.error('💥 Migration failed:', error)
    throw error
  } finally {
    await mysqlConn.end()
  }
}

// Export for use in other scripts
export default migrateSingleTicket

// Run if called directly
if (require.main === module) {
  const ticketId = process.argv[2] ? parseInt(process.argv[2]) : 53
  migrateSingleTicket(ticketId)
    .then(() => {
      console.log('\n✅ Single ticket migration completed!')
      process.exit(0)
    })
    .catch((error) => {
      console.error('❌ Migration failed:', error)
      process.exit(1)
    })
}
