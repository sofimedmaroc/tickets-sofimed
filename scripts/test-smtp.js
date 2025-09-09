const nodemailer = require('nodemailer');

// SMTP Configuration
const SMTP_CONFIG = {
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

// Test email configuration
const TEST_EMAIL = {
  from: 'administrator@sofimedmaroc.com',
  to: 'ismailchabane2@gmail.com',
  subject: 'SMTP Test - Internal Ticket System',
  text: 'This is a test email to verify SMTP configuration is working correctly.',
  html: `
    <h2>SMTP Test Email</h2>
    <p>This is a test email to verify that the SMTP configuration is working correctly.</p>
    <p><strong>Test Details:</strong></p>
    <ul>
      <li>SMTP Host: ${SMTP_CONFIG.host}</li>
      <li>SMTP Port: ${SMTP_CONFIG.port}</li>
      <li>From: ${SMTP_CONFIG.auth.user}</li>
      <li>Test Date: ${new Date().toISOString()}</li>
    </ul>
    <p>If you receive this email, the SMTP configuration is working properly!</p>
  `
};

async function testSMTP() {
  console.log('🔧 Testing SMTP Configuration...');
  console.log(`📧 Host: ${SMTP_CONFIG.host}`);
  console.log(`🔌 Port: ${SMTP_CONFIG.port}`);
  console.log(`👤 User: ${SMTP_CONFIG.auth.user}`);
  console.log(`📬 Sending test email to: ${TEST_EMAIL.to}`);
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

  } catch (error) {
    console.error('❌ SMTP Test Failed:');
    console.error('Error code:', error.code || 'Unknown');
    console.error('Error message:', error.message);
    
    // Provide helpful error suggestions
    if (error.code === 'EAUTH') {
      console.log('\n💡 Suggestions:');
      console.log('- Check username and password are correct');
      console.log('- Ensure account is not locked or requires 2FA');
      console.log('- Verify that "less secure app access" is enabled (if applicable)');
    } else if (error.code === 'ECONNECTION') {
      console.log('\n💡 Suggestions:');
      console.log('- Check network connectivity');
      console.log('- Verify SMTP host and port are correct');
      console.log('- Check if firewall is blocking the connection');
    }
    
    process.exit(1);
  }
}

// Run the test
testSMTP()
  .then(() => {
    console.log('\n🎉 SMTP test completed successfully!');
    process.exit(0);
  })
  .catch((error) => {
    console.error('\n💥 Unexpected error:', error);
    process.exit(1);
  });
