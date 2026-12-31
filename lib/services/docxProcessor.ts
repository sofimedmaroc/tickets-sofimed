import PizZip from 'pizzip'
import Docxtemplater from 'docxtemplater'
import fs from 'fs/promises'
import path from 'path'
import sharp from 'sharp'

function templateErrorMessages(error: unknown): string | null {
  if (typeof error !== 'object' || error === null || !('properties' in error)) return null
  const properties = error.properties
  if (typeof properties !== 'object' || properties === null || !('errors' in properties)) return null
  if (!Array.isArray(properties.errors)) return null

  return properties.errors.map((item: unknown) => {
    if (typeof item === 'object' && item !== null && 'message' in item) {
      return String(item.message)
    }
    return 'Unknown template error'
  }).join(', ')
}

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
    render: function(placeholderValue: unknown) {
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
    get: function(placeholderValue: unknown) {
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
  data: Record<string, unknown>,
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
    
  } catch (error: unknown) {
    console.error('Error processing DOCX template:', error)
    const errorMessages = templateErrorMessages(error)
    if (errorMessages) throw new Error(`Template processing error: ${errorMessages}`)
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
  data: Record<string, unknown>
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
  data: Record<string, unknown>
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
    
    // Image placeholders are replaced by the calling document workflow after rendering.
    const processedData = { ...data }
    console.log('Rendering DOCX template')
    
    // Render the document with the provided data
    doc.render(processedData)
    
    // Get the document as a buffer
    const buffer = doc.getZip().generate({
      type: 'nodebuffer',
      compression: 'DEFLATE'
    })
    
    return buffer
    
  } catch (error: unknown) {
    console.error('Error processing DOCX template from buffer:', error)
    const errorMessages = templateErrorMessages(error)
    if (errorMessages) throw new Error(`Template processing error: ${errorMessages}`)
    throw error
  }
}

/** Replace the image attached to a DOCX picture placeholder's alt text. */
export async function replaceDocxPlaceholderImage(
  documentBuffer: Buffer,
  placeholder: string,
  imageBuffer: Buffer,
): Promise<Buffer> {
  const zip = new PizZip(documentBuffer)
  const documentXml = zip.file('word/document.xml')?.asText()
  const relationshipsXml = zip.file('word/_rels/document.xml.rels')?.asText()
  if (!documentXml || !relationshipsXml) throw new Error('DOCX image parts are missing')

  const escapedPlaceholder = placeholder.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
  const marker = new RegExp(`(<wp:docPr\\b[^>]*\\bdescr="${escapedPlaceholder}"[^>]*>)`)
  const markerMatch = marker.exec(documentXml)
  if (!markerMatch) throw new Error(`DOCX image placeholder ${placeholder} was not found`)

  const followingXml = documentXml.slice(markerMatch.index, markerMatch.index + 5000)
  const relationshipMatch = /<a:blip\b[^>]*\br:embed="([^"]+)"/.exec(followingXml)
  if (!relationshipMatch) throw new Error('DOCX image relationship was not found')

  const relationshipId = relationshipMatch[1]
  const inlineStart = followingXml.lastIndexOf('<wp:inline', relationshipMatch.index)
  const inlineExtent = inlineStart >= 0
    ? /<wp:extent\b[^>]*\bcx="(\d+)"[^>]*\bcy="(\d+)"/.exec(followingXml.slice(inlineStart, relationshipMatch.index))
    : null
  if (!inlineExtent) throw new Error('DOCX image dimensions were not found')
  const aspectRatio = Number(inlineExtent[2]) / Number(inlineExtent[1])
  const canvasWidth = Math.max(1, Math.floor(Math.min(1200, Math.sqrt(1_000_000 / aspectRatio))))
  const canvasHeight = Math.max(1, Math.round(canvasWidth * aspectRatio))
  const containedImage = await sharp(imageBuffer, { limitInputPixels: 2_000_000 })
    .rotate()
    .resize(canvasWidth, canvasHeight, {
      fit: 'contain',
      background: { r: 255, g: 255, b: 255, alpha: 0 },
    })
    .png()
    .toBuffer()
  const relationshipPattern = new RegExp(
    `<Relationship\\b(?=[^>]*\\bId="${relationshipId}")(?=[^>]*\\bTarget="([^"]+)")[^>]*/?>`,
  )
  const relationship = relationshipPattern.exec(relationshipsXml)
  if (!relationship) throw new Error('DOCX image relationship target was not found')

  const target = relationship[1].replace(/^\/+/, '')
  const mediaPath = target.startsWith('word/') ? target : `word/${target}`
  if (!zip.file(mediaPath)) throw new Error('DOCX image asset was not found')
  zip.file(mediaPath, containedImage)
  zip.file('word/document.xml', documentXml.replaceAll(placeholder, ''))

  return zip.generate({ type: 'nodebuffer', compression: 'DEFLATE' })
}
