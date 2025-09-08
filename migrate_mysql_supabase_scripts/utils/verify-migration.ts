/**
 * VERIFY MIGRATION RESULTS
 * 
 * This script provides a final summary of the migration results
 * and checks for any issues like duplicates.
 */

import { createSupabaseClient } from './database-connections'

async function verifyMigration() {
  const supabase = createSupabaseClient()

  try {
    console.log('🔍 MIGRATION VERIFICATION REPORT\n')

    // 1. Count migrated tickets
    const { data: tickets, error: ticketsError } = await supabase
      .from('tickets')
      .select('id, old_id, title, status, created_at')
      .not('old_id', 'is', null)
      .order('old_id', { ascending: true })

    if (ticketsError) {
      throw new Error(`Failed to fetch tickets: ${ticketsError.message}`)
    }

    console.log(`🎫 MIGRATED TICKETS: ${tickets?.length || 0}`)

    // Check for duplicate old_ids
    const oldIds = tickets?.map(t => t.old_id) || []
    const uniqueOldIds = [...new Set(oldIds)]
    
    if (oldIds.length !== uniqueOldIds.length) {
      console.log(`⚠️  WARNING: Found ${oldIds.length - uniqueOldIds.length} duplicate old_id values`)
      
      // Find duplicates
      const duplicates = oldIds.filter((id, index) => oldIds.indexOf(id) !== index)
      const uniqueDuplicates = [...new Set(duplicates)]
      
      console.log(`   Duplicate old_ids: ${uniqueDuplicates.join(', ')}`)
      
      for (const dupId of uniqueDuplicates) {
        const dupTickets = tickets?.filter(t => t.old_id === dupId)
        console.log(`   old_id=${dupId} appears ${dupTickets?.length} times:`)
        dupTickets?.forEach(t => {
          console.log(`      - ${t.id} (${t.title.substring(0, 50)}...)`)
        })
      }
    } else {
      console.log(`✅ No duplicate old_id values found`)
    }

    // 2. Count messages
    const { data: messages, error: messagesError } = await supabase
      .from('ticket_messages')
      .select('id, ticket_id, message_type, metadata')
      .in('ticket_id', tickets?.map(t => t.id) || [])

    if (messagesError) {
      throw new Error(`Failed to fetch messages: ${messagesError.message}`)
    }

    console.log(`\n💬 MIGRATED MESSAGES: ${messages?.length || 0}`)

    // Count message types
    const fromDescription = messages?.filter(m => m.metadata?.migrated_from_description) || []
    const fromComments = messages?.filter(m => m.metadata?.migrated_from_comment) || []
    
    console.log(`   📝 From descriptions: ${fromDescription.length}`)
    console.log(`   💬 From comments: ${fromComments.length}`)

    // 3. Show sample of migrated tickets
    console.log(`\n📋 SAMPLE MIGRATED TICKETS (first 10):`)
    tickets?.slice(0, 10).forEach((ticket, index) => {
      console.log(`   ${index + 1}. old_id=${ticket.old_id} -> ${ticket.id}`)
      console.log(`      Title: "${ticket.title}"`)
      console.log(`      Status: ${ticket.status}`)
      console.log('')
    })

    // 4. Show tickets by status
    console.log(`📊 TICKETS BY STATUS:`)
    const statusCounts = tickets?.reduce((acc: any, ticket) => {
      acc[ticket.status] = (acc[ticket.status] || 0) + 1
      return acc
    }, {}) || {}

    Object.entries(statusCounts).forEach(([status, count]) => {
      console.log(`   ${status}: ${count}`)
    })

    // 5. Show migration date range
    if (tickets && tickets.length > 0) {
      const dates = tickets.map(t => new Date(t.created_at)).sort()
      const oldest = dates[0]
      const newest = dates[dates.length - 1]
      
      console.log(`\n📅 TICKET DATE RANGE:`)
      console.log(`   Oldest: ${oldest.toLocaleDateString()}`)
      console.log(`   Newest: ${newest.toLocaleDateString()}`)
    }

    console.log(`\n✅ MIGRATION VERIFICATION COMPLETED`)

  } catch (error) {
    console.error('❌ Verification failed:', error)
  }
}

// Export for use in other scripts
export default verifyMigration

// Run if called directly
if (require.main === module) {
  verifyMigration()
    .then(() => {
      console.log('\n🎯 Verification completed!')
      process.exit(0)
    })
    .catch((error) => {
      console.error('❌ Verification failed:', error)
      process.exit(1)
    })
}
