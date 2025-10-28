/**
 * Utility functions for disposition PDF generation
 */

export function getDispositionTemplateForSubsidiary(subsidiaryName: string): string {
  const normalizedName = subsidiaryName.toLowerCase()
  
  console.log('Normalized subsidiary name:', normalizedName)

  
  if (normalizedName.includes('sofimed')) {
    return 'disposition_sofimed.docx'
  } else if (normalizedName.includes('petronaco')) {
    return 'disposition_petronaco.docx'
  } else if (normalizedName.includes('sonepam')) {
    return 'disposition_sonepam.docx'
  } else if (normalizedName.includes('jensen')) {
    return 'disposition_jensen.docx'
  } else {
    // Default to sofimed template if no match
    return 'disposition_sofimed.docx'
  }
}

export interface DispositionData {
  nom_complet: string
  departement: string
  date: string
  date_y: string
  date_mise_service: string
  product: string
  marque: string
  serie: string
  societe: string
  subsidiary_logo: string
}

export function prepareDispositionData(
  userName: string,
  department: string,
  subsidiary: string,
  modelName: string,
  brand: string,
  serialNumber: string,
  assignedDate: string,
  subsidiaryLogo: string = ''
): DispositionData {
  const currentDate = new Date().toISOString().split('T')[0]
  const currentYear = new Date().getFullYear().toString()
  const miseServiceDate = assignedDate ? new Date(assignedDate).toISOString().split('T')[0] : currentDate

  return {
    nom_complet: userName,
    departement: department,
    date: currentDate,
    date_y: currentYear,
    date_mise_service: miseServiceDate,
    product: modelName,
    marque: brand,
    serie: serialNumber,
    societe: subsidiary,
    subsidiary_logo: subsidiaryLogo
  }
}
