const PizZip = require('pizzip');
const Docxtemplater = require('docxtemplater');
const fs = require('fs-extra');

/**
 * Process a DOCX template by replacing variables with provided data
 * @param {string} templatePath - Path to the DOCX template file
 * @param {Object} data - Data object containing values to replace variables
 * @param {string} outputPath - Path where the processed DOCX will be saved
 */
async function processDocxTemplate(templatePath, data, outputPath) {
  try {
    // Read the template file
    const content = await fs.readFile(templatePath);
    
    // Create a new instance of PizZip with the content
    const zip = new PizZip(content);
    
    // Create a new instance of Docxtemplater with the zip
    const doc = new Docxtemplater(zip, {
      paragraphLoop: true,
      linebreaks: true,
      delimiters: {
        start: '${',
        end: '}'
      }
    });
    
    // Render the document with the provided data
    doc.render(data);
    
    // Get the document as a buffer
    const buffer = doc.getZip().generate({
      type: 'nodebuffer',
      compression: 'DEFLATE'
    });
    
    // Write the processed document to the output path
    await fs.writeFile(outputPath, buffer);
    
    console.log(`DOCX template processed successfully: ${outputPath}`);
    
  } catch (error) {
    console.error('Error processing DOCX template:', error);
    
    // Handle specific docxtemplater errors
    if (error.properties && error.properties.errors instanceof Array) {
      const errorMessages = error.properties.errors.map(err => err.message).join(', ');
      throw new Error(`Template processing error: ${errorMessages}`);
    }
    
    throw error;
  }
}

/**
 * Validate template variables against provided data
 * @param {string} templatePath - Path to the DOCX template file
 * @param {Object} data - Data object to validate against
 * @returns {Object} Validation result with missing and extra variables
 */
async function validateTemplateVariables(templatePath, data) {
  try {
    const content = await fs.readFile(templatePath);
    const zip = new PizZip(content);
    const doc = new Docxtemplater(zip);
    
    // Extract variables from template
    const templateVariables = doc.getFullText().match(/\$\{([^}]+)\}/g) || [];
    const cleanVariables = templateVariables.map(v => v.replace(/\$\{|\}/g, ''));
    
    // Check for missing variables
    const missingVariables = cleanVariables.filter(v => !(v in data));
    
    // Check for extra variables in data
    const extraVariables = Object.keys(data).filter(k => !cleanVariables.includes(k));
    
    return {
      templateVariables: cleanVariables,
      missingVariables,
      extraVariables,
      isValid: missingVariables.length === 0
    };
    
  } catch (error) {
    console.error('Error validating template variables:', error);
    throw error;
  }
}

module.exports = {
  processDocxTemplate,
  validateTemplateVariables
};
