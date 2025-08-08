import PizZip from 'pizzip'
import Docxtemplater from 'docxtemplater'
import fs from 'fs/promises'
import path from 'path'

/**
 * Get image as base64 from local file or URL
 */
async function getImageAsBase64(imagePath: string): Promise<{ base64: string; contentType: string } | null> {
  try {
    // Check if it's a local file path
    if (imagePath.startsWith('/')) {
      // It's a local file, read it directly
      const fullPath = path.join(process.cwd(), 'public', imagePath)
      const imageBuffer = await fs.readFile(fullPath)
      const base64 = imageBuffer.toString('base64')
      
      // Determine content type from file extension
      const ext = path.extname(imagePath).toLowerCase()
      const contentTypeMap: Record<string, string> = {
        '.png': 'image/png',
        '.jpg': 'image/jpeg',
        '.jpeg': 'image/jpeg',
        '.webp': 'image/webp',
        '.gif': 'image/gif'
      }
      const contentType = contentTypeMap[ext] || 'image/png'
      
      console.log(`Loaded local image: ${imagePath} (${contentType})`)
      return { base64, contentType }
    } else if (imagePath.startsWith('http')) {
      // It's a URL, download it
      const response = await fetch(imagePath)
      if (!response.ok) {
        console.error('Failed to download image:', response.statusText)
        return null
      }
      
      const buffer = await response.arrayBuffer()
      const base64 = Buffer.from(buffer).toString('base64')
      
      // Determine content type from response headers
      const contentType = response.headers.get('content-type') || 'image/png'
      
      return { base64, contentType }
    } else {
      console.error('Invalid image path:', imagePath)
      return null
    }
  } catch (error) {
    console.error('Error getting image as base64:', error)
    return null
  }
}

/**
 * Custom image module for docxtemplater
 */
function createImageModule() {
  return {
    render: function(placeholderValue: any) {
      if (placeholderValue && typeof placeholderValue === 'string' && placeholderValue.startsWith('data:image')) {
        // Extract base64 data from data URL
        const matches = placeholderValue.match(/^data:([^;]+);base64,(.+)$/)
        if (matches) {
          const [, contentType, base64Data] = matches
          const extension = contentType.includes('png') ? '.png' : 
                           contentType.includes('jpeg') ? '.jpg' : 
                           contentType.includes('webp') ? '.webp' : '.png'
          
          return {
            value: base64Data,
            width: 200,
            height: 100,
            extension: extension,
            errors: []
          }
        }
      }
      return null
    },
    get: function(placeholderValue: any) {
      return this.render(placeholderValue)
    }
  }
}

/**
 * Process a DOCX template by replacing variables with provided data
 * @param templatePath - Path to the DOCX template file
 * @param data - Data object containing values to replace variables
 * @param outputPath - Path where the processed DOCX will be saved
 */
export async function processDocxTemplate(
  templatePath: string, 
  data: Record<string, any>, 
  outputPath: string
): Promise<void> {
  try {
    // Read the template file
    const content = await fs.readFile(templatePath)
    
    // Create a new instance of PizZip with the content
    const zip = new PizZip(content)
    
    // Create a new instance of Docxtemplater with the zip
    const doc = new Docxtemplater(zip, {
      paragraphLoop: true,
      linebreaks: true,
      delimiters: {
        start: '${',
        end: '}'
      },
      nullGetter: () => ''
    })
    
    // Render the document with the provided data
    doc.render(data)
    
    // Get the document as a buffer
    const buffer = doc.getZip().generate({
      type: 'nodebuffer',
      compression: 'DEFLATE'
    })
    
    // Write the processed document to the output path
    await fs.writeFile(outputPath, buffer)
    
    console.log(`DOCX template processed successfully: ${outputPath}`)
    
  } catch (error: any) {
    console.error('Error processing DOCX template:', error)
    
    // Handle specific docxtemplater errors
    if (error.properties && error.properties.errors instanceof Array) {
      const errorMessages = error.properties.errors.map((err: any) => err.message).join(', ')
      throw new Error(`Template processing error: ${errorMessages}`)
    }
    
    throw error
  }
}

/**
 * Validate template variables against provided data
 * @param templatePath - Path to the DOCX template file
 * @param data - Data object to validate against
 * @returns Validation result with missing and extra variables
 */
export async function validateTemplateVariables(
  templatePath: string, 
  data: Record<string, any>
): Promise<{
  templateVariables: string[]
  missingVariables: string[]
  extraVariables: string[]
  isValid: boolean
}> {
  try {
    const content = await fs.readFile(templatePath)
    const zip = new PizZip(content)
    const doc = new Docxtemplater(zip)
    
    // Extract variables from template
    const templateVariables = doc.getFullText().match(/\$\{([^}]+)\}/g) || []
    const cleanVariables = templateVariables.map((v: string) => v.replace(/\$\{|\}/g, ''))
    
    // Check for missing variables
    const missingVariables = cleanVariables.filter((v: string) => !(v in data))
    
    // Check for extra variables in data
    const extraVariables = Object.keys(data).filter((k: string) => !cleanVariables.includes(k))
    
    return {
      templateVariables: cleanVariables,
      missingVariables,
      extraVariables,
      isValid: missingVariables.length === 0
    }
    
  } catch (error) {
    console.error('Error validating template variables:', error)
    throw error
  }
}

/**
 * Process DOCX template from buffer (for API routes)
 * @param templateBuffer - Buffer containing the DOCX template
 * @param data - Data object containing values to replace variables
 * @returns Buffer containing the processed DOCX
 */
export async function processDocxTemplateFromBuffer(
  templateBuffer: Buffer, 
  data: Record<string, any>
): Promise<Buffer> {
  try {
    // Create a new instance of PizZip with the buffer
    const zip = new PizZip(templateBuffer)
    
    // Create a new instance of Docxtemplater with the zip
    const doc = new Docxtemplater(zip, {
      paragraphLoop: true,
      linebreaks: true,
      delimiters: {
        start: '${',
        end: '}'
      },
      nullGetter: () => ''
    })
    
    // Since templates already have logos embedded, we don't need to process logos
    const processedData = { ...data }
    console.log('Using template with embedded logo - no logo processing needed')
    
    // Render the document with the provided data
    doc.render(processedData)
    
    // Get the document as a buffer
    const buffer = doc.getZip().generate({
      type: 'nodebuffer',
      compression: 'DEFLATE'
    })
    
    return buffer
    
  } catch (error: any) {
    console.error('Error processing DOCX template from buffer:', error)
    
    // Handle specific docxtemplater errors
    if (error.properties && error.properties.errors instanceof Array) {
      const errorMessages = error.properties.errors.map((err: any) => err.message).join(', ')
      throw new Error(`Template processing error: ${errorMessages}`)
    }
    
    throw error
  }
}
