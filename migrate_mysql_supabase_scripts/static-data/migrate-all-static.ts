import { migrateCategories } from './migrate-categories'
import { testConnections } from '../utils/database-connections'

async function migrateAllStaticData() {
  console.log('🚀 Starting static data migration...')
  
  // Test connections first
  console.log('🔍 Testing database connections...')
  const connectionsOk = await testConnections()
  
  if (!connectionsOk) {
    console.error('❌ Database connections failed. Please check your configuration.')
    return false
  }
  
  console.log('✅ Database connections successful')
  
  // Run migrations in order
  const migrations = [
    { name: 'Categories', fn: migrateCategories }
  ]
  
  for (const migration of migrations) {
    console.log(`\n📋 Running ${migration.name} migration...`)
    const success = await migration.fn()
    
    if (!success) {
      console.error(`❌ ${migration.name} migration failed!`)
      return false
    }
    
    console.log(`✅ ${migration.name} migration completed`)
  }
  
  console.log('\n🎉 All static data migrations completed successfully!')
  return true
}

// Run the migration if this file is executed directly
if (require.main === module) {
  migrateAllStaticData()
    .then(success => {
      if (success) {
        console.log('🎉 Static data migration completed!')
        process.exit(0)
      } else {
        console.log('💥 Static data migration failed!')
        process.exit(1)
      }
    })
    .catch(error => {
      console.error('💥 Unexpected error:', error)
      process.exit(1)
    })
}

export { migrateAllStaticData }
