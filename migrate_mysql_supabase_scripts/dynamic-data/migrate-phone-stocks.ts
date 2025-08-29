import { createMySQLConnection, createSupabaseClient } from '../utils/database-connections'

// MySQL stocks_phone table structure:
// id, name, date_achat, marque, modele, serie, imei_1, imei_2, user_id, id_societe,
// departement_id, id_category, indicatif, created_at, updated_at, prix_achat,
// date_mise_service, valeur_actuelle, commentaire, archive

// Supabase stock_models table structure:
// id, model_number, old_id, old_user_id, name, description, characteristics, 
// category_id, brand, model, specifications, purchase_price, sell_price, 
// is_active, notes, created_at, updated_at

export async function migratePhoneStocks() {
  console.log('🚀 Starting phone stocks migration...')
  
  try {
    const mysqlConn = await createMySQLConnection()
    const supabase = createSupabaseClient()
    
    // Step 1: Fetch phone stocks from MySQL
    console.log('📥 Fetching phone stocks from MySQL...')
    const [mysqlPhoneStocks] = await mysqlConn.execute(
      `SELECT 
        id, name, date_achat, marque, modele, serie, imei_1, imei_2, user_id, id_societe,
        departement_id, id_category, indicatif, created_at, updated_at, prix_achat,
        date_mise_service, valeur_actuelle, commentaire, archive
      FROM stocks_phone 
      ORDER BY id`
    ) as [any[], any]
    
    console.log(`📊 Found ${mysqlPhoneStocks.length} phone stocks in MySQL`)
    
    if (mysqlPhoneStocks.length === 0) {
      console.log('⚠️  No phone stocks found in MySQL')
      await mysqlConn.end()
      return true
    }
    
    // Step 2: Get category mapping (MySQL ID to Supabase UUID)
    console.log('🔄 Getting category mapping...')
    const { data: categories, error: categoryError } = await supabase
      .from('stock_categories')
      .select('id, name, old_id')
    
    if (categoryError) {
      console.error('❌ Error fetching categories:', categoryError)
      await mysqlConn.end()
      return false
    }
    
    // Create category mapping using old_id
    const categoryMappingById = new Map<number, string>()
    
    categories.forEach(cat => {
      if (cat.old_id) {
        categoryMappingById.set(cat.old_id, cat.id)
      }
    })
    
    console.log(`📋 Found ${categories.length} categories in Supabase`)
    console.log(`📋 Categories with old_id: ${categoryMappingById.size}`)
    
    // Step 3: Map MySQL data to Supabase structure
    console.log('🔄 Mapping data structure...')
    
    const mappedPhoneStocks = mysqlPhoneStocks.map((phone: any) => {
      // Build specifications JSON
      const specifications: any = {}
      
             if (phone.serie) specifications.serial_number = phone.serie
       if (phone.imei_1) specifications.imei_1 = phone.imei_1
       if (phone.imei_2) specifications.imei_2 = phone.imei_2
       if (phone.date_achat) specifications.purchase_date = phone.date_achat
       if (phone.date_mise_service) specifications.service_date = phone.date_mise_service
      
      return {
        old_id: phone.id,
        old_user_id: phone.user_id,
        name: phone.name,
        brand: phone.marque,
        model: phone.modele,
        purchase_price: phone.prix_achat ? parseFloat(phone.prix_achat) : null,
        sell_price: phone.valeur_actuelle ? parseFloat(phone.valeur_actuelle) : null,
        notes: phone.commentaire,
        specifications: specifications,
        is_active: phone.archive === 0, // Invert archive logic
        created_at: phone.created_at,
        updated_at: phone.updated_at,
        mysql_category_id: phone.id_category
      }
    })
    
    console.log('📝 Mapped phone stocks:')
    mappedPhoneStocks.forEach(phone => {
      console.log(`  - ${phone.name} (${phone.brand} ${phone.model})`)
    })
    
    // Step 4: Insert into Supabase
    console.log('📤 Inserting phone stocks into Supabase...')
    
    let successCount = 0
    let errorCount = 0
    
    for (const phoneStock of mappedPhoneStocks) {
      try {
        // Get category UUID using old_id mapping
        const categoryId = categoryMappingById.get(phoneStock.mysql_category_id)
        
        if (!categoryId) {
          console.warn(`⚠️  No category mapping found for MySQL category ID ${phoneStock.mysql_category_id}`)
          errorCount++
          continue
        }
        
        console.log(`📝 Using old_id mapping for category ID ${phoneStock.mysql_category_id}`)
        
        const { data, error } = await supabase
          .from('stock_models')
          .insert({
            old_id: phoneStock.old_id,
            old_user_id: phoneStock.old_user_id,
            name: phoneStock.name,
            brand: phoneStock.brand,
            model: phoneStock.model,
            category_id: categoryId,
            purchase_price: phoneStock.purchase_price,
            sell_price: phoneStock.sell_price,
            notes: phoneStock.notes,
            specifications: phoneStock.specifications,
            is_active: phoneStock.is_active
          })
          .select()
        
        if (error) {
          console.error(`❌ Error inserting phone stock "${phoneStock.name}":`, error)
          errorCount++
        } else {
          console.log(`✅ Phone stock "${phoneStock.name}" inserted successfully`)
          if (data && data.length > 0) {
            console.log(`   Supabase ID: ${data[0].id}`)
            console.log(`   Model Number: ${data[0].model_number}`)
          }
          successCount++
        }
      } catch (error) {
        console.error(`❌ Exception inserting phone stock "${phoneStock.name}":`, error)
        errorCount++
      }
    }
    
    // Step 5: Verify migration
    console.log('🔍 Verifying migration...')
    
    const { data: supabasePhoneStocks, error: verifyError } = await supabase
      .from('stock_models')
      .select('*')
      .not('old_id', 'is', null)
      .order('name')
    
    if (verifyError) {
      console.error('❌ Error verifying phone stocks:', verifyError)
    } else {
      console.log('📊 Migration Results:')
      console.log(`✅ Successfully migrated: ${successCount} phone stocks`)
      console.log(`❌ Failed: ${errorCount} phone stocks`)
      console.log(`📊 Total stock models in Supabase: ${supabasePhoneStocks.length}`)
      
      console.log('📋 Phone stocks in Supabase:')
      supabasePhoneStocks.forEach(phone => {
        console.log(`  - ${phone.name} (${phone.brand} ${phone.model}) - ${phone.model_number}`)
      })
    }
    
    await mysqlConn.end()
    
    console.log('✅ Phone stocks migration completed!')
    return true
    
  } catch (error) {
    console.error('❌ Phone stocks migration failed:', error)
    return false
  }
}

// Run the migration if this file is executed directly
if (require.main === module) {
  migratePhoneStocks()
    .then(success => {
      if (success) {
        console.log('🎉 Phone stocks migration completed!')
        process.exit(0)
      } else {
        console.log('💥 Phone stocks migration failed!')
        process.exit(1)
      }
    })
    .catch(error => {
      console.error('💥 Unexpected error:', error)
      process.exit(1)
    })
}
