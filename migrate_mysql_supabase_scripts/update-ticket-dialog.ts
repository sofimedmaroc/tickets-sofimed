import fs from 'fs'
import path from 'path'

// New categories to replace the old ones
const NEW_CATEGORIES = [
  { value: 'Odoo/Open', label: 'Odoo/Open' },
  { value: 'Office 365', label: 'Office 365' },
  { value: 'Support IT', label: 'Support IT' },
  { value: 'Autre', label: 'Autre' }
]

function updateTicketDialog() {
  console.log('🔄 Updating ticket create dialog with new categories...')
  
  const filePath = path.join(__dirname, '../components/ticket-create-dialog.tsx')
  
  try {
    // Read the current file
    let content = fs.readFileSync(filePath, 'utf8')
    
    // Find the SelectContent section with categories
    const selectContentRegex = /<SelectContent>[\s\S]*?<\/SelectContent>/
    const match = content.match(selectContentRegex)
    
    if (!match) {
      console.error('❌ Could not find SelectContent section in ticket-create-dialog.tsx')
      return false
    }
    
    // Create new SelectContent with new categories
    const newSelectContent = `<SelectContent>
                    ${NEW_CATEGORIES.map(cat => 
                      `                    <SelectItem value="${cat.value}">${cat.label}</SelectItem>`
                    ).join('\n')}
                  </SelectContent>`
    
    // Replace the old SelectContent with the new one
    content = content.replace(selectContentRegex, newSelectContent)
    
    // Write the updated content back to the file
    fs.writeFileSync(filePath, content, 'utf8')
    
    console.log('✅ Successfully updated ticket-create-dialog.tsx with new categories')
    console.log('📝 New categories:')
    NEW_CATEGORIES.forEach(cat => {
      console.log(`  - ${cat.value}`)
    })
    
    return true
    
  } catch (error) {
    console.error('❌ Error updating ticket create dialog:', error)
    return false
  }
}

// Run the update if this file is executed directly
if (require.main === module) {
  const success = updateTicketDialog()
  
  if (success) {
    console.log('🎉 Ticket dialog update completed!')
    process.exit(0)
  } else {
    console.log('💥 Ticket dialog update failed!')
    process.exit(1)
  }
}

export { updateTicketDialog }
