/**
 * DEBUG TICKETS MIGRATION
 * 
 * This script helps debug and verify the tickets migration process
 * by showing data comparisons before and after migration.
 */

import { createMySQLConnection, createSupabaseClient } from './database-connections'

async function debugTickets() {
  const mysqlConn = await createMySQLConnection()
  const supabase = createSupabaseClient()

  try {
    console.log('🔍 DEBUG: Tickets Migration Analysis\n')

    // 1. Check MySQL tickets (first 5)
    console.log('📋 MySQL Tickets (first 5):')
    const [mysqlTickets] = await mysqlConn.execute(`
      SELECT id, user_id, title, priority, status, agent_id, id_societe, created_at 
      FROM tickets 
      ORDER BY created_at DESC 
      LIMIT 5
    `) as [any[], any]

    mysqlTickets.forEach((ticket, index) => {
      console.log(`   ${index + 1}. ID: ${ticket.id}`)
      console.log(`      Title: "${ticket.title}"`)
      console.log(`      Creator: user_id=${ticket.user_id}`)
      console.log(`      Agent: agent_id=${ticket.agent_id || 'none'}`)
      console.log(`      Status: ${ticket.status}`)
      console.log(`      Priority: ${ticket.priority}`)
      console.log(`      Subsidiary: id_societe=${ticket.id_societe || 'none'}`)
      console.log(`      Created: ${ticket.created_at}`)
      console.log('')
    })

    // 2. Check profile mappings for these tickets
    console.log('👥 Profile Mappings:')
    const userIds = [...new Set(mysqlTickets.flatMap(t => [t.user_id, t.agent_id].filter(Boolean)))]
    
    const { data: profiles } = await supabase
      .from('profiles')
      .select('id, old_id, full_name, department')
      .in('old_id', userIds)

    profiles?.forEach((profile: any) => {
      console.log(`   old_id=${profile.old_id} -> ${profile.id} (${profile.full_name}) [${profile.department || 'No Dept'}]`)
    })
    console.log('')

    // 3. Check subsidiary mappings
    console.log('🏢 Subsidiary Mappings:')
    const subsidiaryIds = mysqlTickets.map(t => t.id_societe).filter(Boolean)
    
    if (subsidiaryIds.length > 0) {
      const { data: subsidiaries } = await supabase
        .from('subsidiaries')
        .select('name, old_id')
        .in('old_id', subsidiaryIds)

      subsidiaries?.forEach((sub: any) => {
        console.log(`   old_id=${sub.old_id} -> "${sub.name}"`)
      })
    } else {
      console.log('   No subsidiaries to map')
    }
    console.log('')

    // 4. Check existing migrated tickets
    console.log('🎫 Existing Migrated Tickets:')
    const { data: existingTickets } = await supabase
      .from('tickets')
      .select('id, old_id, title, status, participants')
      .not('old_id', 'is', null)
      .order('created_at', { ascending: false })
      .limit(10)

    if (existingTickets && existingTickets.length > 0) {
      existingTickets.forEach((ticket: any, index: number) => {
        console.log(`   ${index + 1}. old_id=${ticket.old_id} -> ${ticket.id}`)
        console.log(`      Title: "${ticket.title}"`)
        console.log(`      Status: ${ticket.status}`)
        console.log(`      Participants: ${JSON.stringify(ticket.participants, null, 2)}`)
        console.log('')
      })
    } else {
      console.log('   No migrated tickets found yet')
    }

    // 5. Check ticket messages for migrated tickets
    if (existingTickets && existingTickets.length > 0) {
      console.log('💬 Messages for Migrated Tickets:')
      const ticketIds = existingTickets.map((t: any) => t.id)
      
      const { data: messages } = await supabase
        .from('ticket_messages')
        .select(`
          id, ticket_id, content, message_type, created_at,
          sender:profiles!ticket_messages_sender_id_fkey(full_name)
        `)
        .in('ticket_id', ticketIds)
        .order('created_at', { ascending: true })

      messages?.forEach((message: any) => {
        const ticket = existingTickets.find((t: any) => t.id === message.ticket_id)
        console.log(`   Ticket old_id=${ticket?.old_id}:`)
        console.log(`      Message: "${message.content.substring(0, 100)}${message.content.length > 100 ? '...' : ''}"`)
        console.log(`      Sender: ${message.sender?.full_name}`)
        console.log(`      Type: ${message.message_type}`)
        console.log(`      Created: ${message.created_at}`)
        console.log('')
      })
    }

    // 6. Show table schemas
    console.log('📋 Table Schemas:')
    console.log('\n🎫 Supabase tickets table structure:')
    const { data: ticketsSchema } = await supabase
      .rpc('exec_sql', { 
        sql_query: "SELECT column_name, data_type, is_nullable FROM information_schema.columns WHERE table_name = 'tickets' ORDER BY ordinal_position;" 
      })

    if (ticketsSchema) {
      console.log('   Columns:', ticketsSchema.map((col: any) => `${col.column_name} (${col.data_type})`).join(', '))
    }

    console.log('\n💬 Supabase ticket_messages table structure:')
    const { data: messagesSchema } = await supabase
      .rpc('exec_sql', { 
        sql_query: "SELECT column_name, data_type, is_nullable FROM information_schema.columns WHERE table_name = 'ticket_messages' ORDER BY ordinal_position;" 
      })

    if (messagesSchema) {
      console.log('   Columns:', messagesSchema.map((col: any) => `${col.column_name} (${col.data_type})`).join(', '))
    }

  } catch (error) {
    console.error('❌ Debug failed:', error)
  } finally {
    await mysqlConn.end()
  }
}

// Run the debug
debugTickets()
  .then(() => {
    console.log('\n✅ Debug completed!')
    process.exit(0)
  })
  .catch((error) => {
    console.error('❌ Debug failed:', error)
    process.exit(1)
  })
