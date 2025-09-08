/**
 * DEBUG SPECIFIC TICKET
 * 
 * This script analyzes a specific ticket and its comments to verify
 * the migration strategy before running the full migration.
 */

import { createMySQLConnection, createSupabaseClient } from './database-connections'

async function debugSpecificTicket(ticketId: number = 53) {
  const mysqlConn = await createMySQLConnection()
  const supabase = createSupabaseClient()

  try {
    console.log(`🔍 DEBUG: Analyzing Ticket ID ${ticketId}\n`)

    // 1. Get the specific ticket from MySQL
    console.log('🎫 MySQL Ticket Details:')
    const [ticketRows] = await mysqlConn.execute(`
      SELECT * FROM tickets WHERE id = ?
    `, [ticketId]) as [any[], any]

    if (ticketRows.length === 0) {
      console.log(`❌ Ticket ID ${ticketId} not found in MySQL`)
      return
    }

    const ticket = ticketRows[0]
    console.log(`   ID: ${ticket.id}`)
    console.log(`   Title: "${ticket.title}"`)
    console.log(`   Description: "${ticket.description}"`)
    console.log(`   Creator: user_id=${ticket.user_id}`)
    console.log(`   Agent: agent_id=${ticket.agent_id || 'none'}`)
    console.log(`   Status: ${ticket.status}`)
    console.log(`   Priority: ${ticket.priority}`)
    console.log(`   Subsidiary: id_societe=${ticket.id_societe || 'none'}`)
    console.log(`   Created: ${ticket.created_at}`)
    console.log(`   Updated: ${ticket.updated_at}`)
    console.log('')

    // 2. Get comments for this ticket
    console.log('💬 MySQL Comments for this Ticket:')
    const [commentRows] = await mysqlConn.execute(`
      SELECT * FROM comments WHERE ticket_id = ? ORDER BY created_at ASC
    `, [ticketId]) as [any[], any]

    if (commentRows.length === 0) {
      console.log('   No comments found for this ticket')
    } else {
      commentRows.forEach((comment: any, index: number) => {
        console.log(`   ${index + 1}. Comment ID: ${comment.id}`)
        console.log(`      User: user_id=${comment.user_id}`)
        console.log(`      Message: "${comment.message}"`)
        console.log(`      Created: ${comment.created_at}`)
        console.log(`      Updated: ${comment.updated_at}`)
        console.log('')
      })
    }

    // 3. Check profile mappings for users involved
    console.log('👥 Profile Mappings for Involved Users:')
    const userIds = [ticket.user_id, ticket.agent_id, ...commentRows.map((c: any) => c.user_id)]
      .filter(Boolean)
      .filter((value, index, self) => self.indexOf(value) === index) // Remove duplicates

    console.log(`   Looking up user_ids: ${userIds.join(', ')}`)

    const { data: profiles } = await supabase
      .from('profiles')
      .select('id, old_id, full_name, department, email')
      .in('old_id', userIds)

    if (profiles && profiles.length > 0) {
      profiles.forEach((profile: any) => {
        console.log(`   old_id=${profile.old_id} -> ${profile.id}`)
        console.log(`      Name: ${profile.full_name}`)
        console.log(`      Email: ${profile.email}`)
        console.log(`      Department: ${profile.department || 'No Dept'}`)
        console.log('')
      })
    } else {
      console.log('   ❌ No profile mappings found! Users migration may be incomplete.')
    }

    // 4. Check subsidiary mapping if needed
    let subsidiaries: any[] = []
    if (ticket.id_societe) {
      console.log('🏢 Subsidiary Mapping:')
      const { data: subsidiaryData } = await supabase
        .from('subsidiaries')
        .select('name, old_id')
        .eq('old_id', ticket.id_societe)

      subsidiaries = subsidiaryData || []
      if (subsidiaries.length > 0) {
        subsidiaries.forEach((sub: any) => {
          console.log(`   old_id=${sub.old_id} -> "${sub.name}"`)
        })
      } else {
        console.log(`   ❌ Subsidiary mapping not found for id_societe=${ticket.id_societe}`)
      }
      console.log('')
    }

    // 5. Show what the migration would create
    console.log('🎯 MIGRATION PREVIEW:')
    console.log('📋 New Supabase Ticket would have:')
    console.log(`   old_id: ${ticket.id}`)
    console.log(`   title: "${ticket.title}"`)
    console.log(`   description: "${ticket.title}" (required, but real content goes to first message)`)
    console.log(`   status: ${ticket.status}`)
    console.log(`   priority: ${ticket.priority}`)
    console.log(`   created_by: [UUID from user_id=${ticket.user_id}]`)
    console.log(`   assigned_to: null (using participants instead)`)
    
    // Build participants preview
    const creatorProfile = profiles?.find((p: any) => p.old_id === ticket.user_id)
    const agentProfile = ticket.agent_id ? profiles?.find((p: any) => p.old_id === ticket.agent_id) : null
    
    console.log('   participants: [')
    if (creatorProfile) {
      console.log(`     {`)
      console.log(`       "type": "user",`)
      console.log(`       "value": "${creatorProfile.id}",`)
      console.log(`       "added_at": "${ticket.created_at}",`)
      console.log(`       "is_creator": true`)
      console.log(`     }${agentProfile && agentProfile.id !== creatorProfile.id ? ',' : ''}`)
    }
    
    if (agentProfile && agentProfile.id !== creatorProfile?.id) {
      console.log(`     {`)
      console.log(`       "type": "user",`)
      console.log(`       "value": "${agentProfile.id}",`)
      console.log(`       "added_at": "${ticket.created_at}",`)
      console.log(`       "is_creator": false`)
      console.log(`     }`)
    }
    console.log('   ]')
    console.log('')

    // 6. Show messages that would be created
    console.log('💬 New Supabase Messages would be:')
    console.log(`1. First Message (from ticket description):`)
    console.log(`   content: "${ticket.description}"`)
    console.log(`   sender_id: [UUID from user_id=${ticket.user_id}]`)
    console.log(`   message_type: "message"`)
    console.log(`   created_at: ${ticket.created_at}`)
    console.log(`   metadata: {"migrated_from_description": true}`)
    console.log('')

    if (commentRows.length > 0) {
      commentRows.forEach((comment: any, index: number) => {
        const senderProfile = profiles?.find((p: any) => p.old_id === comment.user_id)
        console.log(`${index + 2}. Comment Message:`)
        console.log(`   content: "${comment.message}"`)
        console.log(`   sender_id: [UUID from user_id=${comment.user_id}] ${senderProfile ? `(${senderProfile.full_name})` : '(MAPPING MISSING)'}`)
        console.log(`   message_type: "message"`)
        console.log(`   created_at: ${comment.created_at}`)
        console.log(`   metadata: {"migrated_from_comment": true, "original_comment_id": ${comment.id}}`)
        console.log('')
      })
    }

    // 7. Readiness check
    console.log('✅ MIGRATION READINESS CHECK:')
    const missingProfiles = userIds.filter(userId => !profiles?.some((p: any) => p.old_id === userId))
    
    if (missingProfiles.length > 0) {
      console.log(`❌ Missing profile mappings for user_ids: ${missingProfiles.join(', ')}`)
      console.log('   → Run user migration first!')
    } else {
      console.log('✅ All user profiles mapped correctly')
    }

    if (ticket.id_societe && (!subsidiaries || subsidiaries.length === 0)) {
      console.log(`❌ Missing subsidiary mapping for id_societe=${ticket.id_societe}`)
      console.log('   → Run subsidiary migration first!')
    } else if (ticket.id_societe) {
      console.log('✅ Subsidiary mapping found')
    } else {
      console.log('✅ No subsidiary to map')
    }

    console.log('')
    console.log('📊 SUMMARY:')
    console.log(`   Ticket: 1 ticket ready to migrate`)
    console.log(`   Messages: ${1 + commentRows.length} messages would be created`)
    console.log(`   Participants: ${agentProfile && agentProfile.id !== creatorProfile?.id ? 2 : 1} participants`)
    console.log(`   Dependencies: ${missingProfiles.length === 0 ? 'All satisfied' : 'Missing profiles'}`)

  } catch (error) {
    console.error('❌ Debug failed:', error)
  } finally {
    await mysqlConn.end()
  }
}

// Export for use in other scripts
export default debugSpecificTicket

// Run if called directly
if (require.main === module) {
  const ticketId = process.argv[2] ? parseInt(process.argv[2]) : 53
  debugSpecificTicket(ticketId)
    .then(() => {
      console.log('\n✅ Specific ticket debug completed!')
      process.exit(0)
    })
    .catch((error) => {
      console.error('❌ Debug failed:', error)
      process.exit(1)
    })
}
