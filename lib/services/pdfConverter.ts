import { exec } from 'child_process'
import { promisify } from 'util'
import fs from 'fs/promises'
import path from 'path'

const execAsync = promisify(exec)

/**
 * Convert a DOCX file to PDF using LibreOffice
 * @param inputPath - Path to the input DOCX file
 * @param outputPath - Path where the PDF will be saved
 */
export async function convertToPdf(inputPath: string, outputPath: string): Promise<void> {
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

    // Try different LibreOffice commands and paths
    const libreOfficeCommands = [
      'libreoffice',
      'soffice',
      '/usr/bin/libreoffice',
      '/usr/bin/soffice',
      '/opt/libreoffice/program/soffice',
      '/snap/bin/libreoffice',
      'flatpak run org.libreoffice.LibreOffice'
    ]

    let conversionSuccessful = false
    let lastError: any = null

    for (const command of libreOfficeCommands) {
      try {
        const fullCommand = `${command} --headless --convert-to pdf --outdir "${outputDir}" "${inputPath}"`
        console.log(`Trying LibreOffice command: ${fullCommand}`)
        
        const { stdout, stderr } = await execAsync(fullCommand)
        
        if (stderr && !stderr.includes('Warning')) {
          console.warn('LibreOffice stderr:', stderr)
        }
        
        console.log(`PDF conversion successful with command: ${command}`)
        console.log('LibreOffice stdout:', stdout)
        conversionSuccessful = true
        break
        
      } catch (error: any) {
        console.log(`Failed with command ${command}:`, error.message)
        lastError = error
        continue
      }
    }

    if (!conversionSuccessful) {
      console.error('All LibreOffice commands failed. Last error:', lastError)
      throw new Error(`LibreOffice is not installed or not found in PATH. Tried commands: ${libreOfficeCommands.join(', ')}`)
    }
    
  } catch (error: any) {
    console.error('Error converting to PDF:', error)
    
    // Check if LibreOffice is installed
    if (error.message.includes('LibreOffice is not installed')) {
      throw error
    }
    
    throw new Error(`PDF conversion failed: ${error.message}`)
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
    
    const timestamp = Date.now()
    const tempDocxPath = path.join(tempDir, `temp-${timestamp}.docx`)
    
    // Write DOCX buffer to temporary file
    await fs.writeFile(tempDocxPath, docxBuffer)
    
    // Convert to PDF - LibreOffice will create the PDF with the same base name
    const baseName = path.basename(tempDocxPath, '.docx')
    const expectedPdfPath = path.join(tempDir, `${baseName}.pdf`)
    
    // Use convertToPdf with the expected output path
    await convertToPdf(tempDocxPath, expectedPdfPath)
    
    // Read the generated PDF
    const pdfBuffer = await fs.readFile(expectedPdfPath)
    
    // Clean up temporary files
    try {
      await fs.unlink(tempDocxPath)
      await fs.unlink(expectedPdfPath)
    } catch (cleanupError) {
      console.warn('Failed to cleanup temporary files:', cleanupError)
    }
    
    return pdfBuffer
    
  } catch (error) {
    console.error('Error converting DOCX buffer to PDF:', error)
    throw error
  }
}

/**
 * Check if LibreOffice is available on the system
 * @returns True if LibreOffice is available
 */
export async function checkLibreOfficeAvailability(): Promise<boolean> {
  const libreOfficeCommands = [
    'libreoffice --version',
    'soffice --version',
    '/usr/bin/libreoffice --version',
    '/usr/bin/soffice --version',
    '/opt/libreoffice/program/soffice --version',
    '/snap/bin/libreoffice --version',
    'flatpak run org.libreoffice.LibreOffice --version'
  ]

  for (const command of libreOfficeCommands) {
    try {
      console.log(`Checking LibreOffice availability with: ${command}`)
      await execAsync(command)
      console.log(`LibreOffice found with command: ${command}`)
      return true
    } catch (error) {
      console.log(`Command ${command} failed:`, error)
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
  const libreOfficeCommands = [
    'libreoffice --version',
    'soffice --version',
    '/usr/bin/libreoffice --version',
    '/usr/bin/soffice --version',
    '/opt/libreoffice/program/soffice --version',
    '/snap/bin/libreoffice --version',
    'flatpak run org.libreoffice.LibreOffice --version'
  ]

  for (const command of libreOfficeCommands) {
    try {
      const { stdout } = await execAsync(command)
      return stdout.trim()
    } catch (error) {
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
      } catch (error) {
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
