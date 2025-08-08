import { NextResponse } from 'next/server'
import { checkLibreOfficeAvailability, getLibreOfficeVersion } from '@/lib/services/pdfConverter'

export async function GET() {
  try {
    // Check LibreOffice availability
    const libreOfficeAvailable = await checkLibreOfficeAvailability()
    const libreOfficeVersion = libreOfficeAvailable ? await getLibreOfficeVersion() : null

    return NextResponse.json({
      status: 'OK',
      message: 'Template processing service is running',
      services: {
        docxProcessing: true,
        pdfConversion: libreOfficeAvailable,
        libreOffice: {
          available: libreOfficeAvailable,
          version: libreOfficeVersion
        }
      },
      timestamp: new Date().toISOString()
    })

  } catch (error) {
    console.error('Health check error:', error)
    return NextResponse.json(
      { 
        status: 'ERROR',
        message: 'Service health check failed',
        error: error instanceof Error ? error.message : 'Unknown error'
      },
      { status: 500 }
    )
  }
}
