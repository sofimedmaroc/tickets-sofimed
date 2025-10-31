"use server"

import nodemailer from 'nodemailer'

/**
 * SMTP Configuration from environment variables
 */
const getSmtpConfig = () => {
  const host = process.env.SMTP_HOST
  const port = parseInt(process.env.SMTP_PORT || '587', 10)
  const user = process.env.SMTP_USER
  const password = process.env.SMTP_PASSWORD

  if (!host || !user || !password) {
    throw new Error('SMTP configuration is incomplete. Please set SMTP_HOST, SMTP_USER, and SMTP_PASSWORD environment variables.')
  }

  return {
    host,
    port,
    secure: port === 465, // true for 465, false for other ports
    auth: {
      user,
      pass: password,
    },
    tls: {
      ciphers: 'SSLv3',
    },
  }
}

/**
 * Get or create SMTP transporter (singleton pattern)
 */
let transporter: nodemailer.Transporter | null = null

const getTransporter = (): nodemailer.Transporter => {
  if (!transporter) {
    const config = getSmtpConfig()
    transporter = nodemailer.createTransport(config)
  }
  return transporter
}

/**
 * Send an email using SMTP
 * @param options - Email options (to, subject, html, text)
 * @returns Promise with success status and message ID or error
 */
export async function sendEmail(options: {
  to: string | string[]
  subject: string
  html: string
  text?: string
}): Promise<{ success: boolean; messageId?: string; error?: string }> {
  try {
    const smtpConfig = getSmtpConfig()
    const transport = getTransporter()

    const mailOptions = {
      from: smtpConfig.auth.user,
      to: Array.isArray(options.to) ? options.to.join(', ') : options.to,
      subject: options.subject,
      html: options.html,
      text: options.text || options.subject, // Fallback to subject if no text provided
    }

    const info = await transport.sendMail(mailOptions)
    
    return {
      success: true,
      messageId: info.messageId,
    }
  } catch (error) {
    const errorMessage = error instanceof Error ? error.message : 'Unknown error'
    console.error('❌ Error sending email:', errorMessage)
    return {
      success: false,
      error: errorMessage,
    }
  }
}

/**
 * Send email to multiple recipients with deduplication
 * @param recipients - Array of email addresses
 * @param subject - Email subject
 * @param html - Email HTML content
 * @returns Promise with results for each recipient
 */
export async function sendEmailToRecipients(
  recipients: string[],
  subject: string,
  html: string
): Promise<Array<{ email: string; success: boolean; error?: string }>> {
  // Deduplicate recipients
  const uniqueRecipients = [...new Set(recipients.filter(email => email && email.trim()))]

  if (uniqueRecipients.length === 0) {
    console.warn('⚠️ No valid recipients provided')
    return []
  }

  // Send emails in parallel (non-blocking)
  const results = await Promise.allSettled(
    uniqueRecipients.map(async (email) => {
      const result = await sendEmail({
        to: email,
        subject,
        html,
      })
      return { email, ...result }
    })
  )

  // Format results
  return results.map((result, index) => {
    if (result.status === 'fulfilled') {
      return result.value
    } else {
      return {
        email: uniqueRecipients[index],
        success: false,
        error: result.reason?.message || 'Unknown error',
      }
    }
  })
}

/**
 * Get admin email addresses from environment variable
 * Format: comma-separated or space-separated emails
 * Example: ADMIN_EMAILS="admin1@example.com,admin2@example.com"
 */
export  async function getAdminEmails(): Promise<string[]> {
  const adminEmailsEnv = process.env.ADMIN_EMAILS || ''
  if (!adminEmailsEnv.trim()) {
    return []
  }

  // Support both comma and space separation
  return adminEmailsEnv
    .split(/[,;\s]+/)
    .map(email => email.trim())
    .filter(email => email && email.includes('@'))
}

