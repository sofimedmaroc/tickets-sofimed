const libre = require('libreoffice-convert');
const fs = require('fs-extra');
const { promisify } = require('util');

// Convert libre.convert to use promises
const convertAsync = promisify(libre.convert);

/**
 * Convert a DOCX file to PDF using LibreOffice
 * @param {string} inputPath - Path to the input DOCX file
 * @param {string} outputPath - Path where the PDF will be saved
 */
async function convertToPdf(inputPath, outputPath) {
  try {
    // Check if input file exists
    if (!await fs.pathExists(inputPath)) {
      throw new Error(`Input file not found: ${inputPath}`);
    }

    // Read the input file
    const inputBuffer = await fs.readFile(inputPath);
    
    // Convert DOCX to PDF
    const pdfBuffer = await convertAsync(inputBuffer, '.pdf', undefined);
    
    // Write the PDF to the output path
    await fs.writeFile(outputPath, pdfBuffer);
    
    console.log(`PDF conversion successful: ${outputPath}`);
    
  } catch (error) {
    console.error('Error converting to PDF:', error);
    
    // Check if LibreOffice is installed
    if (error.message.includes('libreoffice') || error.message.includes('soffice')) {
      throw new Error('LibreOffice is not installed or not found in PATH. Please install LibreOffice to enable PDF conversion.');
    }
    
    throw new Error(`PDF conversion failed: ${error.message}`);
  }
}

/**
 * Check if LibreOffice is available on the system
 * @returns {Promise<boolean>} True if LibreOffice is available
 */
async function checkLibreOfficeAvailability() {
  try {
    const { exec } = require('child_process');
    const { promisify } = require('util');
    const execAsync = promisify(exec);
    
    // Try to run libreoffice --version
    await execAsync('libreoffice --version');
    return true;
  } catch (error) {
    try {
      // Try alternative command for some systems
      const { exec } = require('child_process');
      const { promisify } = require('util');
      const execAsync = promisify(exec);
      
      await execAsync('soffice --version');
      return true;
    } catch (secondError) {
      return false;
    }
  }
}

/**
 * Get LibreOffice version if available
 * @returns {Promise<string|null>} LibreOffice version or null if not available
 */
async function getLibreOfficeVersion() {
  try {
    const { exec } = require('child_process');
    const { promisify } = require('util');
    const execAsync = promisify(exec);
    
    const { stdout } = await execAsync('libreoffice --version');
    return stdout.trim();
  } catch (error) {
    try {
      const { exec } = require('child_process');
      const { promisify } = require('util');
      const execAsync = promisify(exec);
      
      const { stdout } = await execAsync('soffice --version');
      return stdout.trim();
    } catch (secondError) {
      return null;
    }
  }
}

module.exports = {
  convertToPdf,
  checkLibreOfficeAvailability,
  getLibreOfficeVersion
};
