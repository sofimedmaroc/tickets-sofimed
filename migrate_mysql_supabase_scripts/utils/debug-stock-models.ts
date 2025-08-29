import { createMySQLConnection, createSupabaseClient } from './database-connections'

async function debugStockModels() {
  console.log('🔍 Debugging stock models migration...')
  
  try {
    // Test 1: Check MySQL connection and data
    console.log('1️⃣ Testing MySQL connection and data...')
    const mysqlConn = await createMySQLConnection()
    
         const [mysqlStockModels] = await mysqlConn.execute(
       `SELECT 
         id, name_composant, date_achat, created_at, updated_at, user_id, id_societe,
         caractere, modele, serial, address_ip, id_equipement, date_mise_en_service,
         garantie, prix_achat, \`condition\`, anciennete, valeur_actuelle, etat_garantie,
         commentaire, id_categorie, id_departement, marque, archive
       FROM stocks 
       ORDER BY id LIMIT 5`
     ) as [any[], any]
    
    console.log(`✅ MySQL connection successful`)
    console.log(`📊 Found ${mysqlStockModels.length} stock models in MySQL (showing first 5):`)
    mysqlStockModels.forEach((stock: any) => {
      console.log(`   - ID: ${stock.id}, Name: ${stock.name_composant}`)
      console.log(`     Brand: ${stock.marque}, Model: ${stock.modele}`)
      console.log(`     Category ID: ${stock.id_categorie}, User ID: ${stock.user_id}`)
    })
    
    // Test 1.5: Check MySQL categories
    console.log('1.5️⃣ Testing MySQL categories...')
    const [mysqlCategories] = await mysqlConn.execute(
      'SELECT id, nom_categorie FROM category_stock ORDER BY id LIMIT 5'
    ) as [any[], any]
    
    console.log(`📊 Found ${mysqlCategories.length} categories in MySQL (showing first 5):`)
    mysqlCategories.forEach((cat: any) => {
      console.log(`   - ID: ${cat.id}, Name: ${cat.nom_categorie}`)
    })
    
    await mysqlConn.end()
    
    // Test 2: Check Supabase connection
    console.log('2️⃣ Testing Supabase connection...')
    const supabase = createSupabaseClient()
    
    const { data: testData, error: testError } = await supabase
      .from('profiles')
      .select('count')
      .limit(1)
    
    if (testError) {
      console.error('❌ Supabase connection failed:', testError)
      return
    }
    console.log('✅ Supabase connection successful')
    
    // Test 3: Check if stock_models table exists
    console.log('3️⃣ Checking if stock_models table exists...')
    const { data: stockModels, error: tableError } = await supabase
      .from('stock_models')
      .select('*')
      .limit(1)
    
    if (tableError) {
      console.error('❌ stock_models table error:', tableError)
      console.log('📝 The table might not exist or there are permission issues')
      console.log('📝 Run the SQL in sql/enhanced-stock-models-table.sql first')
      return
    }
    console.log('✅ stock_models table exists and is accessible')
    
    // Test 4: Check current stock models
    console.log('4️⃣ Current stock models in Supabase:')
    const { data: allStockModels, error: selectError } = await supabase
      .from('stock_models')
      .select('*')
      .order('name')
    
    if (selectError) {
      console.error('❌ Select error:', selectError)
    } else {
      console.log(`📊 Found ${allStockModels.length} stock models in Supabase:`)
      allStockModels.forEach(stock => {
        console.log(`   - ${stock.name} (${stock.brand} ${stock.model}) - ${stock.model_number}`)
      })
    }
    
    // Test 5: Check stock categories
    console.log('5️⃣ Current stock categories in Supabase:')
    const { data: categories, error: categoryError } = await supabase
      .from('stock_categories')
      .select('*')
      .order('name')
    
    if (categoryError) {
      console.error('❌ Category select error:', categoryError)
    } else {
      console.log(`📊 Found ${categories.length} categories in Supabase:`)
      categories.forEach(cat => {
        console.log(`   - ${cat.name} (${cat.icon})`)
      })
    }
    
    // Test 6: Try to insert a test stock model
    console.log('6️⃣ Testing stock model insertion...')
    const testStockModel = {
      name: 'TEST_STOCK_MODEL',
      brand: 'Test Brand',
      model: 'Test Model',
      category_id: categories?.[0]?.id || '00000000-0000-0000-0000-000000000000',
      specifications: {
        serial_number: 'TEST123',
        ip_address: '192.168.1.100'
      },
      purchase_price: 1000.00,
      sell_price: 1200.00,
      is_active: true
    }
    
    const { data: insertData, error: insertError } = await supabase
      .from('stock_models')
      .insert(testStockModel)
      .select()
    
    if (insertError) {
      console.error('❌ Insert test failed:', insertError)
      console.error('   Error details:', JSON.stringify(insertError, null, 2))
    } else {
      console.log('✅ Insert test successful')
      console.log('   Inserted:', insertData)
      
      // Clean up test data
      console.log('7️⃣ Cleaning up test data...')
      const { error: deleteError } = await supabase
        .from('stock_models')
        .delete()
        .eq('name', 'TEST_STOCK_MODEL')
      
      if (deleteError) {
        console.error('❌ Cleanup failed:', deleteError)
      } else {
        console.log('✅ Test data cleaned up')
      }
    }
    
  } catch (error) {
    console.error('💥 Unexpected error:', error)
  }
}

// Run the debug if this file is executed directly
if (require.main === module) {
  debugStockModels()
    .then(() => {
      console.log('🎉 Stock models debug completed!')
      process.exit(0)
    })
    .catch(error => {
      console.error('💥 Stock models debug failed:', error)
      process.exit(1)
    })
}

export { debugStockModels }
