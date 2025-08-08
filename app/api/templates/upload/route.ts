import { NextRequest, NextResponse } from 'next/server'
import { writeFile, mkdir } from 'fs/promises'
import path from 'path'
import { v4 as uuidv4 } from 'uuid'

export async function POST(request: NextRequest) {
  try {
    const formData = await request.formData()
    const file = formData.get('template') as File

    if (!file) {
      return NextResponse.json(
        { error: 'No template file uploaded' },
        { status: 400 }
      )
    }

    // Validate file type
    if (!file.name.toLowerCase().endsWith('.docx')) {
      return NextResponse.json(
        { error: 'Only .docx files are allowed' },
        { status: 400 }
      )
    }

    // Create templates directory
    const templatesDir = path.join(process.cwd(), 'public', 'templates')
    await mkdir(templatesDir, { recursive: true })

    // Generate unique filename
    const uniqueName = `${Date.now()}-${uuidv4()}-${file.name}`
    const templatePath = path.join(templatesDir, uniqueName)

    // Convert file to buffer and save
    const bytes = await file.arrayBuffer()
    const buffer = Buffer.from(bytes)
    await writeFile(templatePath, buffer)

    return NextResponse.json({
      message: 'Template uploaded successfully',
      filename: uniqueName,
      originalName: file.name,
      path: templatePath
    })

  } catch (error) {
    console.error('Error uploading template:', error)
    return NextResponse.json(
      { error: 'Failed to upload template' },
      { status: 500 }
    )
  }
}
