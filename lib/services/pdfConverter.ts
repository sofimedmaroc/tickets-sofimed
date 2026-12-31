import { exec, execFile } from 'child_process'
import { promisify } from 'util'
import fs from 'fs/promises'
import path from 'path'
import { randomUUID } from 'crypto'
import { pathToFileURL } from 'url'

const execAsync = promisify(exec)
const execFileAsync = promisify(execFile)

type LibreOfficeCommand = { command: string; args: string[] }

function getLibreOfficeCommands(): LibreOfficeCommand[] {
  const windowsInstallRoots = [
    process.env.ProgramFiles,
    process.env["ProgramFiles(x86)"],
  ].filter((root): root is string => Boolean(root))
  const windowsCommands = windowsInstallRoots.flatMap((root) => [
    { command: path.join(root, "LibreOffice", "program", "soffice.exe"), args: [] },
    { command: path.join(root, "LibreOffice", "program", "soffice.com"), args: [] },
  ])

  return [
    ...windowsCommands,
    { command: 'libreoffice', args: [] },
    { command: 'soffice', args: [] },
    { command: '/usr/bin/libreoffice', args: [] },
    { command: '/usr/bin/soffice', args: [] },
    { command: '/opt/libreoffice/program/soffice', args: [] },
    { command: '/snap/bin/libreoffice', args: [] },
    { command: 'flatpak', args: ['run', 'org.libreoffice.LibreOffice'] },
  ]
}

/**
 * Convert a DOCX file to PDF using LibreOffice
 * @param inputPath - Path to the input DOCX file
 * @param outputPath - Path where the PDF will be saved
 */
export async function convertToPdf(
  inputPath: string,
  outputPath: string,
  userProfilePath?: string,
): Promise<void> {
  try {
    // Check if input file exists
    try {
      await fs.access(inputPath)
    } catch {
      throw new Error(`Input file not found: ${inputPath}`)
    }

    // Ensure output directory exists
    const outputDir = path.dirname(outputPath)
    await fs.mkdir(outputDir, { recursive: true })

    const libreOfficeCommands = getLibreOfficeCommands()

    let conversionSuccessful = false
    let lastError: unknown = null

    for (const command of libreOfficeCommands) {
      try {
        const args = [
          ...command.args,
          ...(userProfilePath
            ? [`-env:UserInstallation=${pathToFileURL(userProfilePath).href}`]
            : []),
          '--headless',
          '--convert-to',
          'pdf',
          '--outdir',
          outputDir,
          inputPath,
        ]
        console.log(`Trying LibreOffice executable: ${command.command}`)

        const { stdout, stderr } = await execFileAsync(command.command, args, {
          timeout: 60000,
          maxBuffer: 1024 * 1024,
        })
        
        if (stderr && !stderr.includes('Warning')) {
          console.warn('LibreOffice stderr:', stderr)
        }

        await fs.access(outputPath)
        
        console.log(`PDF conversion successful with executable: ${command.command}`)
        console.log('LibreOffice stdout:', stdout)
        conversionSuccessful = true
        break
        
      } catch (error: unknown) {
        console.log(
          `Failed with executable ${command.command}:`,
          error instanceof Error ? error.message : 'Unknown error',
        )
        lastError = error
        continue
      }
    }

    if (!conversionSuccessful) {
      console.error('All LibreOffice commands failed. Last error:', lastError)
      throw new Error('LibreOffice is not installed or not found in PATH')
    }
    
  } catch (error: unknown) {
    const errorMessage =
      error instanceof Error ? error.message : 'Unknown conversion error'
    console.error('Error converting to PDF:', errorMessage)
    
    // Check if LibreOffice is installed
    if (errorMessage.includes('LibreOffice is not installed')) {
      throw error
    }
    
    throw new Error(`PDF conversion failed: ${errorMessage}`)
  }
}

/**
 * Convert DOCX buffer to PDF using LibreOffice
 * @param docxBuffer - Buffer containing the DOCX file
 * @returns Buffer containing the PDF
 */
export async function convertDocxBufferToPdf(docxBuffer: Buffer): Promise<Buffer> {
  try {
    // Create temporary files
    const tempDir = path.join(process.cwd(), 'temp')
    await fs.mkdir(tempDir, { recursive: true })
    
    const tempDocxPath = path.join(tempDir, `temp-${randomUUID()}.docx`)
    const profilePath = await fs.mkdtemp(path.join(tempDir, 'libreoffice-profile-'))
    const expectedPdfPath = path.join(
      tempDir,
      `${path.basename(tempDocxPath, '.docx')}.pdf`,
    )

    try {
      await fs.writeFile(tempDocxPath, docxBuffer, { flag: 'wx', mode: 0o600 })
      await convertToPdf(tempDocxPath, expectedPdfPath, profilePath)
      return await fs.readFile(expectedPdfPath)
    } finally {
      for (const temporaryPath of [tempDocxPath, expectedPdfPath]) {
        try {
          await fs.unlink(temporaryPath)
        } catch (cleanupError) {
          if ((cleanupError as NodeJS.ErrnoException).code !== 'ENOENT') {
            console.warn('Failed to clean up a temporary PDF conversion file')
          }
        }
      }
      await fs.rm(profilePath, { recursive: true, force: true })
    }
    
  } catch (error: unknown) {
    console.error(
      'Error converting DOCX buffer to PDF:',
      error instanceof Error ? error.message : 'Unknown conversion error',
    )
    throw error
  }
}

/**
 * Check if LibreOffice is available on the system
 * @returns True if LibreOffice is available
 */
export async function checkLibreOfficeAvailability(): Promise<boolean> {
  for (const command of getLibreOfficeCommands()) {
    try {
      console.log(`Checking LibreOffice availability with: ${command.command}`)
      await execFileAsync(command.command, [...command.args, '--version'])
      console.log(`LibreOffice found with command: ${command.command}`)
      return true
    } catch {
      console.log(`Command ${command} failed`)
      continue
    }
  }

  console.log('LibreOffice not found with any command')
  return false
}

/**
 * Get LibreOffice version if available
 * @returns LibreOffice version or null if not available
 */
export async function getLibreOfficeVersion(): Promise<string | null> {
  for (const command of getLibreOfficeCommands()) {
    try {
      const { stdout } = await execFileAsync(command.command, [...command.args, '--version'])
      return stdout.trim()
    } catch {
      continue
    }
  }

  return null
}

/**
 * Install LibreOffice using system package manager (for deployment)
 * This function can be called during deployment setup
 */
export async function installLibreOffice(): Promise<void> {
  try {
    console.log('Installing LibreOffice...')
    
    // Try different package managers
    const commands = [
      'apt-get update && apt-get install -y libreoffice',
      'yum install -y libreoffice',
      'dnf install -y libreoffice',
      'pacman -S --noconfirm libreoffice',
      'brew install --cask libreoffice'
    ]
    
    for (const command of commands) {
      try {
        await execAsync(command)
        console.log('LibreOffice installed successfully')
        return
      } catch {
        console.log(`Failed to install with command: ${command}`)
        continue
      }
    }
    
    throw new Error('Failed to install LibreOffice with any package manager')
    
  } catch (error) {
    console.error('Error installing LibreOffice:', error)
    throw error
  }
}
