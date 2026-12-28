import { NextResponse } from 'next/server'
import { checkLibreOfficeAvailability, getLibreOfficeVersion } from '@/lib/services/pdfConverter'
import { documentError, requireDocumentAccess } from '@/lib/document-security'

export async function GET() {
  const authorization = await requireDocumentAccess(true)
  if (!authorization.ok) return authorization.response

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
    }, { headers: { 'Cache-Control': 'no-store' } })

  } catch (error) {
    console.error('Health check error:', error)
    return documentError(500, 'Service health check failed')
  }
}
