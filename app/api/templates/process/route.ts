import { NextRequest, NextResponse } from 'next/server'
import { readFile, mkdir, writeFile, unlink } from 'fs/promises'
import path from 'path'
import { v4 as uuidv4 } from 'uuid'
import PizZip from 'pizzip'
import Docxtemplater from 'docxtemplater'
import { processDocxTemplateFromBuffer } from '@/lib/services/docxProcessor'
import { convertDocxBufferToPdf } from '@/lib/services/pdfConverter'
import { supabaseAdmin } from '@/lib/supabase-admin'

interface ProcessRequest {
  templateName: string
  data: Record<string, any>
  outputFormat?: 'docx' | 'pdf' | 'both'
  uploadToSupabase?: boolean
  username?: string
  equipmentName?: string
}

export async function POST(request: NextRequest) {
  try {
    const body: ProcessRequest = await request.json()
    const { templateName, data, outputFormat = 'both', uploadToSupabase = false, username, equipmentName } = body

    // Debug: Log the received data
    console.log('Received template processing request:')
    console.log('Template name:', templateName)
    console.log('Data received:', data)
    console.log('Output format:', outputFormat)

    if (!templateName || !data) {
      return NextResponse.json(
        { error: 'Template name and data are required' },
        { status: 400 }
      )
    }

    // Read template file
    const templatesDir = path.join(process.cwd(), 'public', 'templates')
    const templatePath = path.join(templatesDir, templateName)
    
    let templateBuffer: Buffer
    try {
      templateBuffer = await readFile(templatePath)
    } catch (error: any) {
      if (error.code === 'ENOENT') {
        return NextResponse.json(
          { error: 'Template not found' },
          { status: 404 }
        )
      }
      throw error
    }

    // Create outputs directory
    const outputsDir = path.join(process.cwd(), 'temp', 'outputs')
    await mkdir(outputsDir, { recursive: true })

    // Generate unique filename for output
    const timestamp = Date.now()
    const uniqueId = uuidv4()

    // Debug: Extract and log template variables
    const zip = new PizZip(templateBuffer)
    const doc = new Docxtemplater(zip)
    
    // Extract variables from template
    const fullText = doc.getFullText()
    const templateVariables = fullText.match(/\$\{([^}]+)\}/g) || []
    const cleanVariables = templateVariables.map((v: string) => v.replace(/\$\{|\}/g, ''))
    
    console.log('Template variables found:', cleanVariables)
    console.log('Data keys provided:', Object.keys(data))
    console.log('Template text preview:', fullText.substring(0, 500))
    console.log('Logo URL:', data.subsidiary_logo)
    
    // Check for missing variables
    const missingVariables = cleanVariables.filter((v: string) => !(v in data))
    if (missingVariables.length > 0) {
      console.warn('Missing variables in data:', missingVariables)
    }
    
    const result: any = {
      message: 'Template processed successfully',
      files: {},
      debug: {
        templateVariables: cleanVariables,
        dataKeys: Object.keys(data),
        missingVariables,
        extraVariables: Object.keys(data).filter((k: string) => !cleanVariables.includes(k))
      }
    }
    
    // Process the DOCX template
    const processedDocxBuffer = await processDocxTemplateFromBuffer(templateBuffer, data)

    if (outputFormat === 'docx' || outputFormat === 'both') {
      const docxOutputPath = path.join(outputsDir, `output-${timestamp}-${uniqueId}.docx`)
      await writeFile(docxOutputPath, processedDocxBuffer)
      
      result.files.docx = {
        filename: path.basename(docxOutputPath),
        path: docxOutputPath,
        size: processedDocxBuffer.length
      }
    }

    if (outputFormat === 'pdf' || outputFormat === 'both') {
      try {
        // Convert to PDF
        const pdfBuffer = await convertDocxBufferToPdf(processedDocxBuffer)
        
        // Generate filename for both local and Supabase storage
        const date = new Date().toISOString().split('T')[0] // YYYY-MM-DD format
        
        // Sanitize filename to remove invalid characters (/, \, :, *, ?, ", <, >, |)
        const sanitizeFilename = (name: string) => {
          return name.replace(/[/\\:*?"<>|]/g, '-').replace(/\s+/g, '_')
        }
        
        const sanitizedUsername = username ? sanitizeFilename(username) : ''
        const sanitizedEquipmentName = equipmentName ? sanitizeFilename(equipmentName) : ''
        
        const fileName = uploadToSupabase && username && equipmentName 
          ? `${sanitizedUsername}-${sanitizedEquipmentName}-${date}-${uniqueId}.pdf`
          : `output-${timestamp}-${uniqueId}.pdf`
        
        const pdfOutputPath = path.join(outputsDir, fileName)
        await writeFile(pdfOutputPath, pdfBuffer)
        
        result.files.pdf = {
          filename: fileName,
          path: pdfOutputPath,
          size: pdfBuffer.length
        }

        // Upload to Supabase if requested
        if (uploadToSupabase && username && equipmentName) {
          try {
            const filePath = `reports/${fileName}`
            
            // Upload to Supabase Storage
            const { data: uploadData, error: uploadError } = await supabaseAdmin.storage
              .from('assets')
              .upload(filePath, pdfBuffer, {
                contentType: 'application/pdf',
                upsert: true
              })

            if (uploadError) {
              console.error('Supabase upload error:', uploadError)
              result.supabaseError = uploadError.message
            } else {
              // Get public URL
              const { data: urlData } = supabaseAdmin.storage
                .from('assets')
                .getPublicUrl(filePath)

              result.supabaseUpload = {
                success: true,
                filePath: filePath,
                fileName: fileName,
                publicUrl: urlData.publicUrl
              }
            }
          } catch (supabaseError) {
            console.error('Supabase upload failed:', supabaseError)
            result.supabaseError = supabaseError instanceof Error ? supabaseError.message : 'Unknown error'
          }
        }
      } catch (pdfError) {
        console.error('PDF conversion failed:', pdfError)
        result.warning = 'PDF conversion failed, but DOCX was generated successfully'
        result.pdfError = pdfError instanceof Error ? pdfError.message : 'Unknown error'
      }
    }

    return NextResponse.json(result)

  } catch (error) {
    console.error('Error processing template:', error)
    return NextResponse.json(
      { 
        error: 'Failed to process template',
        details: error instanceof Error ? error.message : 'Unknown error'
      },
      { status: 500 }
    )
  }
}
