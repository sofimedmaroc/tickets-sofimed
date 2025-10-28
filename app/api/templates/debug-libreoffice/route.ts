import { NextResponse } from 'next/server'
import { exec } from 'child_process'
import { promisify } from 'util'

const execAsync = promisify(exec)

export async function GET() {
  try {
    const debugInfo: any = {
      timestamp: new Date().toISOString(),
      environment: {
        PATH: process.env.PATH,
        PWD: process.env.PWD,
        USER: process.env.USER,
        HOME: process.env.HOME
      },
      libreOfficeTests: {} as Record<string, { success: boolean; error?: string; code?: number; stdout?: string; stderr?: string }>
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
      } catch (error: any) {
        debugInfo.libreOfficeTests[command] = {
          success: false,
          error: error.message,
          code: error.code
        }
      }
    }

    return NextResponse.json(debugInfo)

  } catch (error) {
    console.error('Debug endpoint error:', error)
    return NextResponse.json(
      { 
        error: 'Debug endpoint failed',
        message: error instanceof Error ? error.message : 'Unknown error'
      },
      { status: 500 }
    )
  }
}
