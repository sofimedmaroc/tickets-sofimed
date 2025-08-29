import { testConnections } from './database-connections'

async function main() {
  console.log('🔍 Testing database connections...')
  
  const success = await testConnections()
  
  if (success) {
    console.log('🎉 All connections successful!')
    process.exit(0)
  } else {
    console.log('💥 Connection test failed!')
    process.exit(1)
  }
}

main().catch(error => {
  console.error('💥 Unexpected error:', error)
  process.exit(1)
})
