/**
 * CLEANUP DUPLICATE TICKETS
 * 
 * This script removes duplicate tickets that may have been created
 * during multiple migration runs.
 */

import { createSupabaseClient } from './database-connections'

async function cleanupDuplicates() {
  const supabase = createSupabaseClient()

  try {
    console.log('🧹 CLEANING UP DUPLICATE TICKETS\n')

    // 1. Find all tickets with old_id
    const { data: allTickets, error: ticketsError } = await supabase
      .from('tickets')
      .select('id, old_id, title, created_at')
      .not('old_id', 'is', null)
      .order('old_id', { ascending: true })

    if (ticketsError) {
      throw new Error(`Failed to fetch tickets: ${ticketsError.message}`)
    }

    console.log(`📊 Found ${allTickets?.length || 0} migrated tickets`)

    // 2. Group by old_id to find duplicates
    const grouped = (allTickets || []).reduce((acc: any, ticket) => {
      const key = ticket.old_id.toString()
      if (!acc[key]) {
        acc[key] = []
      }
      acc[key].push(ticket)
      return acc
    }, {})

    const duplicateGroups = Object.entries(grouped).filter(([_, tickets]) => (tickets as any[]).length > 1)

    if (duplicateGroups.length === 0) {
      console.log('✅ No duplicates found')
      return
    }

    console.log(`🔍 Found duplicates for ${duplicateGroups.length} old_id values\n`)

    let totalDeleted = 0

    // 3. For each duplicate group, keep the oldest (first migrated) and delete the rest
    for (const [oldId, ticketsAny] of duplicateGroups) {
      const tickets = ticketsAny as any[]
      console.log(`🎫 Processing old_id=${oldId} (${tickets.length} duplicates):`)
      
      // Sort by created_at to keep the first one
      const sortedTickets = tickets.sort((a: any, b: any) => new Date(a.created_at).getTime() - new Date(b.created_at).getTime())
      const toKeep = sortedTickets[0]
      const toDelete = sortedTickets.slice(1)

      console.log(`   ✅ Keeping: ${toKeep.id} (${toKeep.title.substring(0, 50)}...)`)
      
      for (const ticket of toDelete) {
        console.log(`   🗑️  Deleting: ${ticket.id}`)
        
        // First delete associated messages
        const { error: messagesError } = await supabase
          .from('ticket_messages')
          .delete()
          .eq('ticket_id', ticket.id)

        if (messagesError) {
          console.error(`     ❌ Failed to delete messages: ${messagesError.message}`)
          continue
        }

        // Then delete the ticket
        const { error: ticketError } = await supabase
          .from('tickets')
          .delete()
          .eq('id', ticket.id)

        if (ticketError) {
          console.error(`     ❌ Failed to delete ticket: ${ticketError.message}`)
        } else {
          console.log(`     ✅ Deleted successfully`)
          totalDeleted++
        }
      }
      console.log('')
    }

    console.log(`🎯 CLEANUP COMPLETED:`)
    console.log(`   🗑️  Deleted: ${totalDeleted} duplicate tickets`)
    console.log(`   ✅ Kept: ${duplicateGroups.length} unique tickets`)

    // 4. Verify cleanup
    console.log(`\n🔍 VERIFICATION AFTER CLEANUP:`)
    const { data: remainingTickets } = await supabase
      .from('tickets')
      .select('old_id')
      .not('old_id', 'is', null)

    const remainingOldIds = remainingTickets?.map(t => t.old_id) || []
    const uniqueRemaining = [...new Set(remainingOldIds)]

    if (remainingOldIds.length === uniqueRemaining.length) {
      console.log(`✅ No duplicates remaining`)
      console.log(`📊 Total unique tickets: ${uniqueRemaining.length}`)
    } else {
      console.log(`⚠️  Still ${remainingOldIds.length - uniqueRemaining.length} duplicates remaining`)
    }

  } catch (error) {
    console.error('❌ Cleanup failed:', error)
  }
}

// Export for use in other scripts
export default cleanupDuplicates

// Run if called directly
if (require.main === module) {
  cleanupDuplicates()
    .then(() => {
      console.log('\n✅ Cleanup completed!')
      process.exit(0)
    })
    .catch((error) => {
      console.error('❌ Cleanup failed:', error)
      process.exit(1)
    })
}
