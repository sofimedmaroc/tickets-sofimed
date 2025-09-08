/**
 * TICKETS MIGRATION SCRIPT
 * 
 * Migrates tickets from MySQL to Supabase with the following strategy:
 * 1. MySQL ticket.description becomes the first message in ticket_messages
 * 2. MySQL ticket.user_id becomes created_by (mapped via profiles.old_id)
 * 3. MySQL ticket.agent_id becomes participant in participants JSONB
 * 4. Creator is always added as participant with is_creator: true
 * 
 * Test mode: Migrates only first 5 tickets for testing
 */

import { createMySQLConnection, createSupabaseClient } from '../utils/database-connections'
import type { Connection } from 'mysql2/promise'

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

interface SupabaseProfile {
  id: string
  old_id: number
  department: string | null
}

interface SupabaseSubsidiary {
  name: string
  old_id: number
}

export async function migrateTickets(testMode = true, limit = 5) {
  const mysqlConn = await createMySQLConnection()
  const supabase = createSupabaseClient()

  try {
    console.log(`🎫 Starting tickets migration (${testMode ? `Test mode - ${limit} tickets` : 'Full migration'})...`)

    // Step 1: Get MySQL tickets
    const query = testMode 
      ? `SELECT * FROM tickets ORDER BY created_at DESC LIMIT ${limit}`
      : `SELECT * FROM tickets ORDER BY created_at ASC`
    
    const [mysqlTickets] = await mysqlConn.execute(query) as [MySQLTicket[], any]
    
    console.log(`📊 Found ${mysqlTickets.length} tickets to migrate`)

    if (mysqlTickets.length === 0) {
      console.log('ℹ️ No tickets found to migrate')
      return
    }

    // Step 2: Get profile mappings (old_id -> UUID)
    const { data: profiles, error: profilesError } = await supabase
      .from('profiles')
      .select('id, old_id, department')

    if (profilesError) {
      throw new Error(`Failed to fetch profiles: ${profilesError.message}`)
    }

    const profileMap = new Map<number, SupabaseProfile>()
    profiles?.forEach(profile => {
      if (profile.old_id) {
        profileMap.set(profile.old_id, {
          id: profile.id,
          old_id: profile.old_id,
          department: profile.department
        })
      }
    })

    console.log(`👥 Loaded ${profileMap.size} profile mappings`)

    // Step 3: Get subsidiary mappings (old_id -> name)
    const { data: subsidiaries, error: subsidiariesError } = await supabase
      .from('subsidiaries')
      .select('name, old_id')

    if (subsidiariesError) {
      throw new Error(`Failed to fetch subsidiaries: ${subsidiariesError.message}`)
    }

    const subsidiaryMap = new Map<number, string>()
    subsidiaries?.forEach(subsidiary => {
      if (subsidiary.old_id) {
        subsidiaryMap.set(subsidiary.old_id, subsidiary.name)
      }
    })

    console.log(`🏢 Loaded ${subsidiaryMap.size} subsidiary mappings`)

    // Step 4: Migrate each ticket
    let successCount = 0
    let errorCount = 0

    for (const mysqlTicket of mysqlTickets) {
      try {
        await migrateTicket(mysqlTicket, supabase, profileMap, subsidiaryMap)
        successCount++
        console.log(`✅ Migrated ticket ${mysqlTicket.id}: "${mysqlTicket.title}"`)
      } catch (error) {
        errorCount++
        console.error(`❌ Failed to migrate ticket ${mysqlTicket.id}:`, error)
      }
    }

    console.log(`\n🎯 Migration completed:`)
    console.log(`   ✅ Success: ${successCount}`)
    console.log(`   ❌ Errors: ${errorCount}`)
    console.log(`   📊 Total: ${mysqlTickets.length}`)

  } catch (error) {
    console.error('💥 Migration failed:', error)
    throw error
  } finally {
    await mysqlConn.end()
  }
}

async function migrateTicket(
  mysqlTicket: MySQLTicket,
  supabase: any,
  profileMap: Map<number, SupabaseProfile>,
  subsidiaryMap: Map<number, string>
) {
  // Step 1: Find creator profile
  const creatorProfile = profileMap.get(mysqlTicket.user_id)
  if (!creatorProfile) {
    throw new Error(`Creator profile not found for user_id: ${mysqlTicket.user_id}`)
  }

  // Step 2: Find agent profile (if exists)
  const agentProfile = mysqlTicket.agent_id ? profileMap.get(mysqlTicket.agent_id) : null

  // Step 3: Find subsidiary (if exists)
  const subsidiaryName = mysqlTicket.id_societe ? subsidiaryMap.get(mysqlTicket.id_societe) : null

  // Step 4: Build participants array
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

  // Step 5: Map status values
  const statusMap: Record<string, string> = {
    'open': 'open',
    'closed': 'closed',
    'in_progress': 'in_progress',
    'pending': 'pending',
    'resolved': 'resolved',
    'cancelled': 'cancelled'
  }

  const mappedStatus = statusMap[mysqlTicket.status] || 'open'

  // Step 6: Map priority values
  const priorityMap: Record<string, string> = {
    'low': 'low',
    'medium': 'medium',
    'high': 'high',
    'urgent': 'urgent'
  }

  const mappedPriority = priorityMap[mysqlTicket.priority] || 'medium'

  // Step 7: Create ticket data
  const ticketData = {
    old_id: mysqlTicket.id,
    title: mysqlTicket.title.trim(),
    description: mysqlTicket.title.trim(), // Required by DB, but we'll use description for first message
    created_by: creatorProfile.id,
    assigned_to: null, // Don't use this - use participants instead
    participants: participants,
    subsidiary: subsidiaryName || 'Unknown',
    department: creatorProfile.department || 'Support IT',
    category: 'Support IT', // Default category
    priority: mappedPriority,
    status: mappedStatus,
    ticket_type: 'request',
    created_at: mysqlTicket.created_at,
    updated_at: mysqlTicket.updated_at
  }

  // Step 8: Insert ticket
  const { data: insertedTicket, error: ticketError } = await supabase
    .from('tickets')
    .insert(ticketData)
    .select()
    .single()

  if (ticketError) {
    throw new Error(`Failed to insert ticket: ${ticketError.message}`)
  }

  // Step 9: Create first message from description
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

  console.log(`   💬 Created first message from description`)
}

// Export for use in other scripts
export default migrateTickets

// Run if called directly
if (require.main === module) {
  // Check command line arguments for full migration
  const isFullMode = process.argv.includes('--full')
  const testMode = !isFullMode
  const limit = isFullMode ? 0 : 5
  
  migrateTickets(testMode, limit)
    .then(() => {
      console.log(isFullMode ? '✅ Full migration completed!' : '✅ Test migration completed!')
      process.exit(0)
    })
    .catch((error) => {
      console.error('❌ Migration failed:', error)
      process.exit(1)
    })
}
