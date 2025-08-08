#!/usr/bin/env node

const { exec } = require('child_process');
const { promisify } = require('util');

const execAsync = promisify(exec);

async function testLibreOffice() {
  console.log('🔍 Testing LibreOffice installation...\n');

  // Test environment
  console.log('📋 Environment:');
  console.log(`PATH: ${process.env.PATH}`);
  console.log(`PWD: ${process.env.PWD}`);
  console.log(`USER: ${process.env.USER}`);
  console.log(`HOME: ${process.env.HOME}\n`);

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
  ];

  console.log('🧪 Testing LibreOffice commands:\n');

  for (const command of commands) {
    try {
      console.log(`Testing: ${command}`);
      const { stdout, stderr } = await execAsync(command);
      
      if (stdout) {
        console.log(`✅ Success: ${stdout.trim()}`);
      }
      if (stderr && !stderr.includes('Warning')) {
        console.log(`⚠️  Stderr: ${stderr.trim()}`);
      }
    } catch (error) {
      console.log(`❌ Failed: ${error.message}`);
    }
    console.log('');
  }

  // Test PDF conversion
  console.log('🔄 Testing PDF conversion...\n');
  
  try {
    // Create a simple test DOCX (this is just a test, not a real DOCX)
    const testDocxPath = './test-template.docx';
    const testPdfPath = './test-output.pdf';
    
    console.log('Creating test DOCX file...');
    // This is a minimal DOCX structure for testing
    const fs = require('fs');
    const testContent = 'PK\x03\x04\x14\x00\x00\x00\x08\x00'; // Minimal ZIP header
    fs.writeFileSync(testDocxPath, testContent);
    
    console.log('Attempting PDF conversion...');
    const { stdout, stderr } = await execAsync(`libreoffice --headless --convert-to pdf --outdir . "${testDocxPath}"`);
    
    console.log('✅ PDF conversion test completed');
    if (stdout) console.log(`Output: ${stdout.trim()}`);
    if (stderr) console.log(`Stderr: ${stderr.trim()}`);
    
    // Cleanup
    try {
      fs.unlinkSync(testDocxPath);
      if (fs.existsSync(testPdfPath)) {
        fs.unlinkSync(testPdfPath);
      }
    } catch (cleanupError) {
      console.log('⚠️  Cleanup failed:', cleanupError.message);
    }
    
  } catch (error) {
    console.log('❌ PDF conversion test failed:', error.message);
  }

  console.log('\n🎯 Summary:');
  console.log('- If you see "Success" messages above, LibreOffice is working');
  console.log('- If you see "Failed" messages, LibreOffice needs to be installed or configured');
  console.log('- Check the deployment logs for more details');
}

testLibreOffice().catch(console.error);
