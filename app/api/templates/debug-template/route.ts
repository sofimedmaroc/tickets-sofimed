import { NextRequest, NextResponse } from 'next/server'
import { readFile } from 'fs/promises'
import path from 'path'
import PizZip from 'pizzip'
import Docxtemplater from 'docxtemplater'

export async function GET() {
  try {
    const templatesDir = path.join(process.cwd(), 'public', 'templates')
    const templatePath = path.join(templatesDir, 'template.docx')
    
    // Read template file
    const templateBuffer = await readFile(templatePath)
    
    // Extract variables from template
    const zip = new PizZip(templateBuffer)
    const doc = new Docxtemplater(zip)
    
    // Get the full text and extract variables
    const fullText = doc.getFullText()
    const templateVariables = fullText.match(/\$\{([^}]+)\}/g) || []
    const cleanVariables = templateVariables.map((v: string) => v.replace(/\$\{|\}/g, ''))
    
    // Sample data that should be sent
    const sampleData = {
      userName: 'John Doe',
      userDepartment: 'IT',
      userRole: 'Developer',
      userEmail: 'john@example.com',
      equipmentName: 'Laptop',
      equipmentSerial: 'SN123456',
      assignmentDate: '2024-01-01',
      equipmentModel: 'ThinkPad X1',
      screenProblem: 'Cracked screen',
      keyboardProblem: 'Missing keys',
      mouseProblem: 'Not working',
      lossProblem: '',
      theftProblem: '',
      motherboardProblem: '',
      otherProblem: '',
      comments: 'Test comment',
      currentDate: new Date().toISOString().split('T')[0]
    }
    
    // Check for missing variables
    const missingVariables = cleanVariables.filter((v: string) => !(v in sampleData))
    const extraVariables = Object.keys(sampleData).filter((k: string) => !cleanVariables.includes(k))
    
    return NextResponse.json({
      templatePath,
      templateSize: templateBuffer.length,
      fullText: fullText.substring(0, 1000) + '...', // First 1000 chars
      templateVariables: cleanVariables,
      sampleData: sampleData,
      missingVariables,
      extraVariables,
      isValid: missingVariables.length === 0
    })
    
  } catch (error) {
    console.error('Error debugging template:', error)
    return NextResponse.json(
      { 
        error: 'Failed to debug template',
        message: error instanceof Error ? error.message : 'Unknown error'
      },
      { status: 500 }
    )
  }
}
