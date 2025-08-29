import { createMySQLConnection, createSupabaseClient } from '../utils/database-connections'

// MySQL stocks table structure:
// name_composant, date_achat, id, created_at, updated_at, user_id, id_societe, 
// caractere, modele, serial, address_ip, id_equipement, date_mise_en_service, 
// garantie, prix_achat, condition, anciennete, valeur_actuelle, etat_garantie, 
// commentaire, id_categorie, id_departement, marque, archive

// Supabase stock_models table structure:
// id, model_number, old_id, old_user_id, name, description, characteristics, 
// category_id, brand, model, specifications, purchase_price, sell_price, 
// is_active, notes, created_at, updated_at

export async function migrateStockModels() {
  console.log('🚀 Starting stock models migration...')
  
  try {
    const mysqlConn = await createMySQLConnection()
    const supabase = createSupabaseClient()
    
    // Step 1: Fetch stock models from MySQL
    console.log('📥 Fetching stock models from MySQL...')
         const [mysqlStockModels] = await mysqlConn.execute(
       `SELECT 
         id, name_composant, date_achat, created_at, updated_at, user_id, id_societe,
         caractere, modele, serial, address_ip, id_equipement, date_mise_en_service,
         garantie, prix_achat, \`condition\`, anciennete, valeur_actuelle, etat_garantie,
         commentaire, id_categorie, id_departement, marque, archive
       FROM stocks 
       ORDER BY id`
     ) as [any[], any]
    
    console.log(`📊 Found ${mysqlStockModels.length} stock models in MySQL`)
    
    if (mysqlStockModels.length === 0) {
      console.log('⚠️  No stock models found in MySQL')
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
    
    // Create category mapping - prefer old_id if available, fallback to name
    const categoryMappingById = new Map<number, string>()
    const categoryMappingByName = new Map<string, string>()
    
    categories.forEach(cat => {
      if (cat.old_id) {
        categoryMappingById.set(cat.old_id, cat.id)
      }
      categoryMappingByName.set(cat.name, cat.id)
    })
    
    console.log(`📋 Found ${categories.length} categories in Supabase`)
    console.log(`📋 Categories with old_id: ${categoryMappingById.size}`)
    console.log(`📋 Categories mapped by name: ${categoryMappingByName.size}`)
    
    // Step 3: Map MySQL data to Supabase structure
    console.log('🔄 Mapping data structure...')
    
    const mappedStockModels = mysqlStockModels.map((stock: any) => {
      // Build specifications JSON
      const specifications: any = {}
      
      if (stock.serial) specifications.serial_number = stock.serial
      if (stock.address_ip) specifications.ip_address = stock.address_ip
      if (stock.id_equipement) specifications.equipment_id = stock.id_equipement
      if (stock.date_achat) specifications.purchase_date = stock.date_achat
      if (stock.date_mise_en_service) specifications.service_date = stock.date_mise_en_service
      if (stock.garantie) specifications.warranty = stock.garantie
      if (stock.condition) specifications.condition = stock.condition
      if (stock.anciennete) specifications.age = stock.anciennete
      if (stock.etat_garantie) specifications.warranty_status = stock.etat_garantie
      
      // Get category UUID (we'll need to handle this mapping)
      let categoryId = null
      // For now, we'll need to get the category name from MySQL and map it
      // This requires additional query to get category name
      
      return {
        old_id: stock.id,
        old_user_id: stock.user_id,
        name: stock.name_composant,
        characteristics: stock.caractere,
        model: stock.modele,
        brand: stock.marque,
        purchase_price: stock.prix_achat ? parseFloat(stock.prix_achat) : null,
        sell_price: stock.valeur_actuelle ? parseFloat(stock.valeur_actuelle) : null,
        notes: stock.commentaire,
        specifications: specifications,
        is_active: stock.archive === 0, // Invert archive logic
        created_at: stock.created_at,
        updated_at: stock.updated_at,
        // We'll handle category_id mapping separately
        mysql_category_id: stock.id_categorie
      }
    })
    
    console.log('📝 Mapped stock models:')
    mappedStockModels.forEach(stock => {
      console.log(`  - ${stock.name} (${stock.brand} ${stock.model})`)
    })
    
         // Step 4: Category mapping is now handled by old_id in Supabase categories
     console.log('🔄 Category mapping using old_id from Supabase categories...')
    
    // Step 5: Insert into Supabase
    console.log('📤 Inserting stock models into Supabase...')
    
    let successCount = 0
    let errorCount = 0
    
         for (const stockModel of mappedStockModels) {
       try {
         // Get category UUID using old_id mapping
         const categoryId = categoryMappingById.get(stockModel.mysql_category_id)
         
         if (!categoryId) {
           console.warn(`⚠️  No category mapping found for MySQL category ID ${stockModel.mysql_category_id}`)
           errorCount++
           continue
         }
         
         console.log(`📝 Using old_id mapping for category ID ${stockModel.mysql_category_id}`)
        
                 const { data, error } = await supabase
           .from('stock_models')
           .insert({
             old_id: stockModel.old_id,
             old_user_id: stockModel.old_user_id,
             name: stockModel.name,
             characteristics: stockModel.characteristics,
             model: stockModel.model,
             brand: stockModel.brand,
             category_id: categoryId,
             purchase_price: stockModel.purchase_price,
             sell_price: stockModel.sell_price,
             notes: stockModel.notes,
             specifications: stockModel.specifications,
             is_active: stockModel.is_active
           })
           .select()
        
        if (error) {
          console.error(`❌ Error inserting stock model "${stockModel.name}":`, error)
          errorCount++
        } else {
          console.log(`✅ Stock model "${stockModel.name}" inserted/updated successfully`)
          if (data && data.length > 0) {
            console.log(`   Supabase ID: ${data[0].id}`)
            console.log(`   Model Number: ${data[0].model_number}`)
          }
          successCount++
        }
      } catch (error) {
        console.error(`❌ Exception inserting stock model "${stockModel.name}":`, error)
        errorCount++
      }
    }
    
    // Step 6: Verify migration
    console.log('🔍 Verifying migration...')
    
    const { data: supabaseStockModels, error: verifyError } = await supabase
      .from('stock_models')
      .select('*')
      .order('name')
    
    if (verifyError) {
      console.error('❌ Error verifying stock models:', verifyError)
    } else {
      console.log('📊 Migration Results:')
      console.log(`✅ Successfully migrated: ${successCount} stock models`)
      console.log(`❌ Failed: ${errorCount} stock models`)
      console.log(`📊 Total in Supabase: ${supabaseStockModels.length} stock models`)
      
      console.log('📋 Stock models in Supabase:')
      supabaseStockModels.forEach(stock => {
        console.log(`  - ${stock.name} (${stock.brand} ${stock.model}) - ${stock.model_number}`)
      })
    }
    
    await mysqlConn.end()
    
    console.log('✅ Stock models migration completed!')
    return true
    
  } catch (error) {
    console.error('❌ Stock models migration failed:', error)
    return false
  }
}

// Run the migration if this file is executed directly
if (require.main === module) {
  migrateStockModels()
    .then(success => {
      if (success) {
        console.log('🎉 Stock models migration completed!')
        process.exit(0)
      } else {
        console.log('💥 Stock models migration failed!')
        process.exit(1)
      }
    })
    .catch(error => {
      console.error('💥 Unexpected error:', error)
      process.exit(1)
    })
}
