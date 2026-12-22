import { getDispositionTemplateForSubsidiary, prepareDispositionData } from './disposition-utils'

// Simple test function to verify template selection
export function testDispositionTemplateSelection() {
  console.log('Testing disposition template selection...')
  
  const testCases = [
    { subsidiary: 'Sofimed', expected: 'disposition_sofimed.docx' },
    { subsidiary: 'SOFIMED', expected: 'disposition_sofimed.docx' },
    { subsidiary: 'Petronaco', expected: 'disposition_petronaco.docx' },
    { subsidiary: 'PETRONACO', expected: 'disposition_petronaco.docx' },
    { subsidiary: 'Sonepam', expected: 'disposition_sonepam.docx' },
    { subsidiary: 'SONEPAM', expected: 'disposition_sonepam.docx' },
    { subsidiary: 'Jensen', expected: 'disposition_jensen.docx' },
    { subsidiary: 'JENSEN', expected: 'disposition_jensen.docx' },
    { subsidiary: 'Unknown Company', expected: 'disposition_sofimed.docx' },
  ]
  
  testCases.forEach(({ subsidiary, expected }) => {
    const result = getDispositionTemplateForSubsidiary(subsidiary)
    const passed = result === expected
    console.log(`${passed ? '✅' : '❌'} ${subsidiary} -> ${result} (expected: ${expected})`)
  })
}

// Test the data preparation function
export function testDispositionDataPreparation() {
  console.log('\nTesting disposition data preparation...')
  
  const testData = prepareDispositionData(
    'John Doe',
    'IT Department',
    'Sofimed',
    'iPhone 15 Pro',
    'Apple',
    'SN123456789',
    '2024-01-15',
    'https://example.com/logo.png'
  )
  
  console.log('Prepared disposition data:', testData)
  
  // Verify required fields are present
  const requiredFields = ['nom_complet', 'departement', 'date', 'date_y', 'date_mise_service', 'product', 'marque', 'serie', 'societe', 'subsidiary_logo']
  const missingFields = requiredFields.filter(field => !testData[field as keyof typeof testData])
  
  if (missingFields.length === 0) {
    console.log('✅ All required fields are present')
  } else {
    console.log('❌ Missing fields:', missingFields)
  }
}

// Run tests if this file is executed directly
if (typeof window !== 'undefined') {
  // Browser environment - can be called from console
  (window as Window & { testDispositionUtils?: Record<string, () => unknown> }).testDispositionUtils = {
    testTemplateSelection: testDispositionTemplateSelection,
    testDataPreparation: testDispositionDataPreparation
  }
}
