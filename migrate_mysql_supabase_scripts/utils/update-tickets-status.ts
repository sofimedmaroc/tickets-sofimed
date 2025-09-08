/**
 * UPDATE TICKETS STATUS
 * 
 * This script updates all tickets in Supabase to a specific status.
 * Useful for bulk status changes during migration or maintenance.
 */

import { createSupabaseClient } from './database-connections'

export async function updateTicketsStatus(newStatus: string = 'closed') {
  const supabase = createSupabaseClient()

  try {
    console.log(`🎫 Starting bulk status update to "${newStatus}"...`)

    // Validate status value
    const validStatuses = ['open', 'in_progress', 'pending', 'resolved', 'closed', 'cancelled']
    if (!validStatuses.includes(newStatus)) {
      throw new Error(`Invalid status: ${newStatus}. Valid statuses: ${validStatuses.join(', ')}`)
    }

    // First, get count of tickets to update
    const { data: beforeCount, error: countError } = await supabase
      .from('tickets')
      .select('id, status', { count: 'exact' })

    if (countError) {
      throw new Error(`Failed to count tickets: ${countError.message}`)
    }

    console.log(`📊 Found ${beforeCount?.length || 0} tickets in database`)

    // Get current status distribution
    const statusCounts = (beforeCount || []).reduce((acc: any, ticket) => {
      acc[ticket.status] = (acc[ticket.status] || 0) + 1
      return acc
    }, {})

    console.log('📈 Current status distribution:')
    Object.entries(statusCounts).forEach(([status, count]) => {
      console.log(`   ${status}: ${count}`)
    })

    // Update all tickets to new status
    console.log(`\n🔄 Updating all tickets to status: "${newStatus}"...`)
    
    const { data: updatedTickets, error: updateError } = await supabase
      .from('tickets')
      .update({ 
        status: newStatus,
        updated_at: new Date().toISOString()
      })
      .neq('status', newStatus) // Only update tickets that aren't already in the target status
      .select('id, ticket_number, title')

    if (updateError) {
      throw new Error(`Failed to update tickets: ${updateError.message}`)
    }

    console.log(`✅ Successfully updated ${updatedTickets?.length || 0} tickets`)

    // Show some examples of updated tickets
    if (updatedTickets && updatedTickets.length > 0) {
      console.log('\n📋 Sample updated tickets:')
      updatedTickets.slice(0, 5).forEach((ticket, index) => {
        console.log(`   ${index + 1}. ${ticket.ticket_number}: "${ticket.title.substring(0, 50)}..."`)
      })
      
      if (updatedTickets.length > 5) {
        console.log(`   ... and ${updatedTickets.length - 5} more tickets`)
      }
    }

    // Verify the update
    const { data: afterCount, error: verifyError } = await supabase
      .from('tickets')
      .select('status', { count: 'exact' })
      .eq('status', newStatus)

    if (verifyError) {
      console.warn('⚠️  Could not verify update:', verifyError.message)
    } else {
      console.log(`\n🎯 Verification: ${afterCount?.length || 0} tickets now have status "${newStatus}"`)
    }

    console.log('\n✅ Bulk status update completed successfully!')

  } catch (error) {
    console.error('❌ Status update failed:', error)
    throw error
  }
}

// Export for use in other scripts
export default updateTicketsStatus

// Run if called directly
if (require.main === module) {
  const targetStatus = process.argv[2] || 'closed'
  
  updateTicketsStatus(targetStatus)
    .then(() => {
      console.log(`\n🎉 All tickets updated to "${targetStatus}" status!`)
      process.exit(0)
    })
    .catch((error) => {
      console.error('❌ Update failed:', error)
      process.exit(1)
    })
}
