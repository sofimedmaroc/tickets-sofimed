const nodemailer = require('nodemailer');

// Default SMTP Configuration
const DEFAULT_SMTP_CONFIG = {
  host: 'smtp.office365.com',
  port: 587,
  secure: false, // true for 465, false for other ports
  auth: {
    user: 'administrator@sofimedmaroc.com',
    pass: 'Tod15086'
  },
  tls: {
    ciphers: 'SSLv3'
  }
};

// Parse command line arguments
const args = process.argv.slice(2);
const getArgValue = (argName) => {
  const index = args.indexOf(argName);
  return index > -1 && index + 1 < args.length ? args[index + 1] : null;
};

// Override config with command line arguments if provided
const SMTP_CONFIG = {
  ...DEFAULT_SMTP_CONFIG,
  host: getArgValue('--host') || DEFAULT_SMTP_CONFIG.host,
  port: parseInt(getArgValue('--port')) || DEFAULT_SMTP_CONFIG.port,
  auth: {
    user: getArgValue('--user') || DEFAULT_SMTP_CONFIG.auth.user,
    pass: getArgValue('--password') || DEFAULT_SMTP_CONFIG.auth.pass
  }
};

// Email configuration
const recipientEmail = getArgValue('--to') || 'ismailchabane2@gmail.com';
const TEST_EMAIL = {
  from: SMTP_CONFIG.auth.user,
  to: recipientEmail,
  subject: getArgValue('--subject') || 'SMTP Test - Internal Ticket System',
  text: 'This is a test email to verify SMTP configuration is working correctly.',
  html: `
    <h2>SMTP Test Email</h2>
    <p>This is a test email to verify that the SMTP configuration is working correctly.</p>
    <p><strong>Test Details:</strong></p>
    <ul>
      <li>SMTP Host: ${SMTP_CONFIG.host}</li>
      <li>SMTP Port: ${SMTP_CONFIG.port}</li>
      <li>From: ${SMTP_CONFIG.auth.user}</li>
      <li>To: ${recipientEmail}</li>
      <li>Test Date: ${new Date().toISOString()}</li>
    </ul>
    <p>If you receive this email, the SMTP configuration is working properly!</p>
    <hr>
    <p><small>This email was sent from the Internal Ticket System SMTP test script.</small></p>
  `
};

function showUsage() {
  console.log(`
📧 SMTP Test Script - Advanced Version

Usage: node scripts/test-smtp-advanced.js [options]

Options:
  --host <host>         SMTP host (default: ${DEFAULT_SMTP_CONFIG.host})
  --port <port>         SMTP port (default: ${DEFAULT_SMTP_CONFIG.port})
  --user <email>        SMTP username (default: ${DEFAULT_SMTP_CONFIG.auth.user})
  --password <pass>     SMTP password (default: configured password)
  --to <email>          Recipient email (default: ismailchabane2@gmail.com)
  --subject <subject>   Email subject (default: SMTP Test - Internal Ticket System)
  --help               Show this help message

Examples:
  # Test with default configuration
  node scripts/test-smtp-advanced.js

  # Test with different recipient
  node scripts/test-smtp-advanced.js --to test@example.com

  # Test with custom SMTP settings
  node scripts/test-smtp-advanced.js --host smtp.gmail.com --port 587 --user myemail@gmail.com --password mypassword --to recipient@test.com

  # Test with custom subject
  node scripts/test-smtp-advanced.js --to admin@company.com --subject "Production SMTP Test"
`);
}

async function testSMTP() {
  // Show help if requested
  if (args.includes('--help') || args.includes('-h')) {
    showUsage();
    return;
  }

  console.log('🔧 Testing SMTP Configuration...');
  console.log(`📧 Host: ${SMTP_CONFIG.host}`);
  console.log(`🔌 Port: ${SMTP_CONFIG.port}`);
  console.log(`👤 User: ${SMTP_CONFIG.auth.user}`);
  console.log(`📬 Sending test email to: ${TEST_EMAIL.to}`);
  console.log(`📝 Subject: ${TEST_EMAIL.subject}`);
  console.log('─'.repeat(50));

  try {
    // Create transporter
    const transporter = nodemailer.createTransport(SMTP_CONFIG);

    // Verify connection
    console.log('🔍 Verifying SMTP connection...');
    await transporter.verify();
    console.log('✅ SMTP connection verified successfully!');

    // Send test email
    console.log('📮 Sending test email...');
    const info = await transporter.sendMail(TEST_EMAIL);
    
    console.log('✅ Email sent successfully!');
    console.log(`📨 Message ID: ${info.messageId}`);
    console.log(`📋 Response: ${info.response}`);
    
    if (info.accepted && info.accepted.length > 0) {
      console.log(`✅ Accepted recipients: ${info.accepted.join(', ')}`);
    }
    
    if (info.rejected && info.rejected.length > 0) {
      console.log(`❌ Rejected recipients: ${info.rejected.join(', ')}`);
    }

    // Additional info if available
    if (info.envelope) {
      console.log(`📮 Envelope from: ${info.envelope.from}`);
      console.log(`📮 Envelope to: ${info.envelope.to.join(', ')}`);
    }

  } catch (error) {
    console.error('❌ SMTP Test Failed:');
    console.error('Error code:', error.code || 'Unknown');
    console.error('Error message:', error.message);
    
    // Provide helpful error suggestions
    if (error.code === 'EAUTH') {
      console.log('\n💡 Authentication Error Suggestions:');
      console.log('- Check username and password are correct');
      console.log('- Ensure account is not locked or suspended');
      console.log('- Verify that 2FA is properly configured');
      console.log('- For Office365: Check if "less secure app access" is enabled');
      console.log('- Consider using app-specific passwords if available');
    } else if (error.code === 'ECONNECTION' || error.code === 'ETIMEDOUT') {
      console.log('\n💡 Connection Error Suggestions:');
      console.log('- Check network connectivity');
      console.log('- Verify SMTP host and port are correct');
      console.log('- Check if firewall is blocking the connection');
      console.log('- Try using different ports (25, 465, 587, 2525)');
    } else if (error.code === 'EENVELOPE') {
      console.log('\n💡 Email Address Error Suggestions:');
      console.log('- Check that sender and recipient email addresses are valid');
      console.log('- Ensure sender email matches the authenticated user');
    }
    
    process.exit(1);
  }
}

// Run the test
testSMTP()
  .then(() => {
    console.log('\n🎉 SMTP test completed successfully!');
    console.log('📧 Check the recipient inbox for the test email.');
    process.exit(0);
  })
  .catch((error) => {
    console.error('\n💥 Unexpected error:', error);
    process.exit(1);
  });
