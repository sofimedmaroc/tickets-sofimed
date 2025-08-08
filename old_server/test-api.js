const fs = require('fs');
const path = require('path');

// Test data based on your template
const testData = {
  username: "John Doe",
  user_dept: "IT Department",
  user_email: "john.doe@company.com",
  equipment_name: "Dell Latitude 5520",
  equipment_serial: "SN123456789ABC",
  assignment_date: "2024-01-15",
  equipment_model: "Latitude 5520",
  screen_problem: "Cracked screen",
  keyboard_problem: "None",
  mouse_problem: "None",
  loss_problem: "None",
  theft_problem: "None",
  motherboard_problem: "None",
  other_problem: "None",
  comment: "Screen cracked after accidental drop. Needs immediate replacement.",
  date: "2024-01-20"
};

// API base URL
const API_BASE = 'http://localhost:3001';

console.log('🚀 DOCX Template Processor API Test');
console.log('=====================================\n');

// Test 1: Health Check
async function testHealthCheck() {
  console.log('1. Testing health check...');
  try {
    const response = await fetch(`${API_BASE}/health`);
    const data = await response.json();
    console.log('✅ Health check passed:', data);
  } catch (error) {
    console.log('❌ Health check failed:', error.message);
  }
  console.log('');
}

// Test 2: List templates
async function testListTemplates() {
  console.log('2. Listing available templates...');
  try {
    const response = await fetch(`${API_BASE}/templates`);
    const data = await response.json();
    console.log('✅ Templates found:', data.templates);
  } catch (error) {
    console.log('❌ Failed to list templates:', error.message);
  }
  console.log('');
}

// Test 3: Process template (if template exists)
async function testProcessTemplate() {
  console.log('3. Testing template processing...');
  try {
    const response = await fetch(`${API_BASE}/process-template`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        templateName: 'template.docx', // Change this to your actual template name
        data: testData
      })
    });
    
    if (response.ok) {
      const data = await response.json();
      console.log('✅ Template processed successfully!');
      console.log('📄 Generated files:');
      console.log(`   DOCX: ${data.files.docx.filename}`);
      console.log(`   PDF: ${data.files.pdf.filename}`);
      console.log(`   Download URLs:`);
      console.log(`   DOCX: ${API_BASE}${data.files.docx.url}`);
      console.log(`   PDF: ${API_BASE}${data.files.pdf.url}`);
    } else {
      const error = await response.json();
      console.log('❌ Template processing failed:', error.error);
    }
  } catch (error) {
    console.log('❌ Failed to process template:', error.message);
  }
  console.log('');
}

// Test 4: List generated files
async function testListFiles() {
  console.log('4. Listing generated files...');
  try {
    const response = await fetch(`${API_BASE}/files`);
    const data = await response.json();
    console.log('✅ Generated files:', data.files.length);
    data.files.forEach(file => {
      console.log(`   📁 ${file.filename} (${file.size} bytes)`);
    });
  } catch (error) {
    console.log('❌ Failed to list files:', error.message);
  }
  console.log('');
}

// Run all tests
async function runTests() {
  await testHealthCheck();
  await testListTemplates();
  await testProcessTemplate();
  await testListFiles();
  
  console.log('🎉 Test completed!');
  console.log('\n📝 Next steps:');
  console.log('1. Upload your DOCX template using: POST /upload-template');
  console.log('2. Process it with your data using: POST /process-template');
  console.log('3. Download the generated files using: GET /download/:filename');
}

// Check if fetch is available (Node.js 18+)
if (typeof fetch === 'undefined') {
  console.log('⚠️  This script requires Node.js 18+ or you need to install node-fetch');
  console.log('   Install node-fetch: npm install node-fetch');
  process.exit(1);
}

// Run the tests
runTests().catch(console.error);
