import { NextResponse } from 'next/server'
import { readdir, stat } from 'fs/promises'
import path from 'path'

export async function GET() {
  try {
    const templatesDir = path.join(process.cwd(), 'public', 'templates')
    
    try {
      const files = await readdir(templatesDir)
      const templates = []
      
      for (const file of files) {
        if (file.toLowerCase().endsWith('.docx')) {
          const filePath = path.join(templatesDir, file)
          const fileStats = await stat(filePath)
          
          templates.push({
            filename: file,
            originalName: file.replace(/^\d+-[a-f0-9-]+-/, ''), // Remove timestamp and UUID
            path: filePath,
            size: fileStats.size,
            createdAt: fileStats.birthtime,
            modifiedAt: fileStats.mtime
          })
        }
      }
      
      return NextResponse.json({ templates })
      
    } catch (error: any) {
      if (error.code === 'ENOENT') {
        // Directory doesn't exist, return empty list
        return NextResponse.json({ templates: [] })
      }
      throw error
    }
    
  } catch (error) {
    console.error('Error listing templates:', error)
    return NextResponse.json(
      { error: 'Failed to list templates' },
      { status: 500 }
    )
  }
}
