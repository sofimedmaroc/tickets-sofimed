import { NextResponse } from 'next/server'
import { exec } from 'child_process'
import { promisify } from 'util'
import { documentError, requireDocumentAccess } from '@/lib/document-security'

const execAsync = promisify(exec)

type LibreOfficeTest = {
  success: boolean
  error?: string
  code?: number | string
  stdout?: string
  stderr?: string
}

export async function GET() {
  if (process.env.NODE_ENV === 'production') {
    return documentError(404, 'Not found')
  }

  const authorization = await requireDocumentAccess(true)
  if (!authorization.ok) return authorization.response

  try {
    const debugInfo: {
      timestamp: string
      libreOfficeTests: Record<string, LibreOfficeTest>
    } = {
      timestamp: new Date().toISOString(),
      libreOfficeTests: {},
    }

    // Test different LibreOffice commands
    const commands = [
      'libreoffice --version',
      'soffice --version',
      '/usr/bin/libreoffice --version',
      '/usr/bin/soffice --version',
      '/opt/libreoffice/program/soffice --version',
      '/snap/bin/libreoffice --version',
      'which libreoffice',
      'which soffice',
      'ls -la /usr/bin/libreoffice',
      'ls -la /usr/bin/soffice',
      'ls -la /opt/libreoffice/program/soffice'
    ]

    for (const command of commands) {
      try {
        const { stdout, stderr } = await execAsync(command)
        debugInfo.libreOfficeTests[command] = {
          success: true,
          stdout: stdout.trim(),
          stderr: stderr.trim()
        }
      } catch (error: unknown) {
        const code = error && typeof error === 'object' && 'code' in error
          ? error.code
          : undefined
        debugInfo.libreOfficeTests[command] = {
          success: false,
          error: 'Command unavailable',
          code: typeof code === 'number' || typeof code === 'string'
            ? code
            : undefined
        }
      }
    }

    return NextResponse.json(debugInfo, {
      headers: { 'Cache-Control': 'no-store' },
    })

  } catch (error) {
    console.error('Debug endpoint error:', error)
    return documentError(500, 'Debug endpoint failed')
  }
}
