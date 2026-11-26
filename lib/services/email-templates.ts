/**
 * Email templates for ticket notifications
 * Uses professional email template structure with SOFIMED branding
 */

const COMPANY_BLUE = '#0057FF' // Adjust to match SOFIMED brand blue
const COMPANY_BLUE_ALT = '#0078D4' // Alternative blue for buttons

/**
 * Get the base URL for ticket links
 */
function getBaseUrl(): string {
  return process.env.NEXT_PUBLIC_SITE_URL || process.env.NEXT_PUBLIC_APP_URL || 'http://localhost:3000'
}

/**
 * Get the logo URL (public URL)
 */
function getLogoUrl(): string {
  const baseUrl = getBaseUrl()
  return `${baseUrl}/logo/sofimed-min.png`
}

/**
 * Base email template wrapper with professional structure
 */
function getEmailWrapper(title: string, description: string, detailsHtml: string, buttonText: string, buttonUrl: string, footerText?: string): string {
  const logoUrl = getLogoUrl()
  
  return `<!DOCTYPE html PUBLIC "-//W3C//DTD XHTML 1.0 Transitional//EN" "http://www.w3.org/TR/xhtml1/DTD/xhtml1-transitional.dtd">
<html xmlns="http://www.w3.org/1999/xhtml" xmlns:v="urn:schemas-microsoft-com:vml" xmlns:o="urn:schemas-microsoft-com:office:office" lang="fr">
<head>
<title></title>
<meta charset="UTF-8" />
<meta http-equiv="Content-Type" content="text/html; charset=UTF-8" />
<!--[if !mso]>-->
<meta http-equiv="X-UA-Compatible" content="IE=edge" />
<!--<![endif]-->
<meta name="x-apple-disable-message-reformatting" content="" />
<meta content="target-densitydpi=device-dpi" name="viewport" />
<meta content="true" name="HandheldFriendly" />
<meta content="width=device-width" name="viewport" />
<meta name="format-detection" content="telephone=no, date=no, address=no, email=no, url=no" />
<style type="text/css">
table {
border-collapse: separate;
table-layout: fixed;
mso-table-lspace: 0pt;
mso-table-rspace: 0pt
}
table td {
border-collapse: collapse
}
.ExternalClass {
width: 100%
}
.ExternalClass,
.ExternalClass p,
.ExternalClass span,
.ExternalClass font,
.ExternalClass td,
.ExternalClass div {
line-height: 100%
}
body, a, li, p, h1, h2, h3 {
-ms-text-size-adjust: 100%;
-webkit-text-size-adjust: 100%;
}
html {
-webkit-text-size-adjust: none !important
}
body {
min-width: 100%;
Margin: 0px;
padding: 0px;
}
body, #innerTable {
-webkit-font-smoothing: antialiased;
-moz-osx-font-smoothing: grayscale
}
#innerTable img+div {
display: none;
display: none !important
}
img {
Margin: 0;
padding: 0;
-ms-interpolation-mode: bicubic
}
h1, h2, h3, p, a {
line-height: inherit;
overflow-wrap: normal;
white-space: normal;
word-break: break-word
}
a {
text-decoration: none
}
h1, h2, h3, p {
min-width: 100%!important;
width: 100%!important;
max-width: 100%!important;
display: inline-block!important;
border: 0;
padding: 0;
margin: 0
}
a[x-apple-data-detectors] {
color: inherit !important;
text-decoration: none !important;
font-size: inherit !important;
font-family: inherit !important;
font-weight: inherit !important;
line-height: inherit !important
}
u + #body a {
color: inherit;
text-decoration: none;
font-size: inherit;
font-family: inherit;
font-weight: inherit;
line-height: inherit;
}
a[href^="mailto"],
a[href^="tel"],
a[href^="sms"] {
color: inherit;
text-decoration: none
}
</style>
<style type="text/css">
@media (min-width: 481px) {
.hd { display: none!important }
}
</style>
<style type="text/css">
@media (max-width: 480px) {
.hm { display: none!important }
}
</style>
<style type="text/css">
@media (max-width: 480px) {
.t35,.t40{mso-line-height-alt:0px!important;line-height:0!important;display:none!important}.t36{padding-top:43px!important;border:0!important;border-radius:0!important}.t30{mso-line-height-alt:26px!important;line-height:26px!important}
}
</style>
<!--[if !mso]>-->
<link href="https://fonts.googleapis.com/css2?family=Inter:wght@500;600;700&family=Albert+Sans:wght@500&display=swap" rel="stylesheet" type="text/css" />
<!--<![endif]-->
<!--[if mso]>
<xml>
<o:OfficeDocumentSettings>
<o:AllowPNG/>
<o:PixelsPerInch>96</o:PixelsPerInch>
</o:OfficeDocumentSettings>
</xml>
<![endif]-->
</head>
<body id="body" class="t43" style="min-width:100%;Margin:0px;padding:0px;background-color:#F9F9F9;"><div class="t42" style="background-color:#F9F9F9;"><table width="100%" cellpadding="0" cellspacing="0" border="0" align="center"><tr><td class="t41" style="font-size:0;line-height:0;mso-line-height-rule:exactly;background-color:#F9F9F9;background-image:none;background-repeat:repeat;background-size:auto;background-position:center top;" valign="top" align="center">
<!--[if mso]>
<v:background xmlns:v="urn:schemas-microsoft-com:vml" fill="true" stroke="false">
<v:fill color="#F9F9F9"/>
</v:background>
<![endif]-->
<table width="100%" cellpadding="0" cellspacing="0" border="0" align="center" id="innerTable"><tr><td><div class="t35" style="mso-line-height-rule:exactly;mso-line-height-alt:70px;line-height:70px;font-size:1px;display:block;">&nbsp;&nbsp;</div></td></tr><tr><td align="center">
<table class="t39" cellpadding="0" cellspacing="0" style="Margin-left:auto;Margin-right:auto;"><tr><td width="480" class="t38" style="width:480px;">
<table class="t37" cellpadding="0" cellspacing="0" width="100%" style="width:100%;"><tr><td class="t36" style="border:1px solid #CECECE;overflow:hidden;background-color:#FFFFFF;padding:50px 40px 40px 40px;border-radius:20px 20px 20px 20px;"><table width="100%" cellpadding="0" cellspacing="0" style="width:100% !important;"><tr><td align="center">
<table class="t4" cellpadding="0" cellspacing="0" style="Margin-left:auto;Margin-right:auto;"><tr><td width="120" class="t3" style="width:120px;">
<table class="t2" cellpadding="0" cellspacing="0" width="100%" style="width:100%;"><tr><td class="t1"><a href="${getBaseUrl()}" style="font-size:0px;" target="_blank"><img class="t0" style="display:block;border:0;height:auto;width:100%;Margin:0;max-width:100%;" width="120" height="auto" alt="SOFIMED" src="${logoUrl}"/></a></td></tr></table>
</td></tr></table>
</td></tr><tr><td><div class="t5" style="mso-line-height-rule:exactly;mso-line-height-alt:40px;line-height:40px;font-size:1px;display:block;">&nbsp;&nbsp;</div></td></tr><tr><td align="center">
<table class="t10" cellpadding="0" cellspacing="0" style="Margin-left:0;Margin-right:auto;"><tr><td width="320" class="t9" style="width:320px;">
<table class="t8" cellpadding="0" cellspacing="0" width="100%" style="width:100%;"><tr><td class="t7"><h1 class="t6" style="margin:0;Margin:0;font-family:Inter,BlinkMacSystemFont,Segoe UI,Helvetica Neue,Arial,sans-serif;line-height:28px;font-weight:600;font-style:normal;font-size:24px;text-decoration:none;text-transform:none;letter-spacing:-1.2px;direction:ltr;color:#111111;text-align:left;mso-line-height-rule:exactly;mso-text-raise:1px;">${title}</h1></td></tr></table>
</td></tr></table>
</td></tr><tr><td><div class="t12" style="mso-line-height-rule:exactly;mso-line-height-alt:24px;line-height:24px;font-size:1px;display:block;">&nbsp;&nbsp;</div></td></tr><tr><td align="left">
<table class="t16" cellpadding="0" cellspacing="0" style="Margin-left:0;Margin-right:auto;"><tr><td width="320" class="t15" style="width:320px;">
<table class="t14" cellpadding="0" cellspacing="0" width="100%" style="width:100%;"><tr><td class="t13"><p class="t11" style="margin:0;Margin:0;font-family:Inter,BlinkMacSystemFont,Segoe UI,Helvetica Neue,Arial,sans-serif;line-height:24px;font-weight:500;font-style:normal;font-size:15px;text-decoration:none;text-transform:none;letter-spacing:-0.6px;direction:ltr;color:#424040;text-align:left;mso-line-height-rule:exactly;mso-text-raise:2px;">${description}</p></td></tr></table>
</td></tr></table>
</td></tr><tr><td><div class="t18" style="mso-line-height-rule:exactly;mso-line-height-alt:32px;line-height:32px;font-size:1px;display:block;">&nbsp;&nbsp;</div></td></tr>
${detailsHtml}
<tr><td><div class="t18" style="mso-line-height-rule:exactly;mso-line-height-alt:48px;line-height:48px;font-size:1px;display:block;">&nbsp;&nbsp;</div></td></tr><tr><td align="center">
<table class="t22" cellpadding="0" cellspacing="0" style="Margin-left:auto;Margin-right:auto;"><tr><td width="320" class="t21" style="width:320px;">
<table class="t20" cellpadding="0" cellspacing="0" width="100%" style="width:100%;"><tr><td class="t19" style="overflow:hidden;background-color:${COMPANY_BLUE_ALT};text-align:center;line-height:40px;mso-line-height-rule:exactly;mso-text-raise:8px;border-radius:8px 8px 8px 8px;"><a class="t17" href="${buttonUrl}" style="display:block;margin:0;Margin:0;font-family:Inter,BlinkMacSystemFont,Segoe UI,Helvetica Neue,Arial,sans-serif;line-height:40px;font-weight:700;font-style:normal;font-size:15px;text-decoration:none;letter-spacing:-0.5px;direction:ltr;color:#FFFFFF;text-align:center;mso-line-height-rule:exactly;mso-text-raise:8px;" target="_blank">${buttonText}</a></td></tr></table>
</td></tr></table>
</td></tr><tr><td><div class="t24" style="mso-line-height-rule:exactly;mso-line-height-alt:48px;line-height:48px;font-size:1px;display:block;">&nbsp;&nbsp;</div></td></tr>${footerText ? `<tr><td align="left">
<table class="t28" cellpadding="0" cellspacing="0" style="Margin-left:0;Margin-right:auto;"><tr><td width="320" class="t27" style="width:320px;">
<table class="t26" cellpadding="0" cellspacing="0" width="100%" style="width:100%;"><tr><td class="t25"><p class="t23" style="margin:0;Margin:0;font-family:Inter,BlinkMacSystemFont,Segoe UI,Helvetica Neue,Arial,sans-serif;line-height:22px;font-weight:400;font-style:normal;font-size:13px;text-decoration:none;text-transform:none;letter-spacing:-0.4px;direction:ltr;color:#666666;text-align:left;mso-line-height-rule:exactly;mso-text-raise:2px;">${footerText}</p></td></tr></table>
</td></tr></table>
</td></tr><tr><td><div class="t30" style="mso-line-height-rule:exactly;mso-line-height-alt:40px;line-height:40px;font-size:1px;display:block;">&nbsp;&nbsp;</div></td></tr>` : ''}<tr><td align="center">
<table class="t34" cellpadding="0" cellspacing="0" style="Margin-left:auto;Margin-right:auto;"><tr><td width="318" class="t33" style="width:420px;">
<table class="t32" cellpadding="0" cellspacing="0" width="100%" style="width:100%;"><tr><td class="t31" style="overflow:hidden;background-color:#F2EFF3;padding:20px 30px 20px 30px;border-radius:8px 8px 8px 8px;"><p class="t29" style="margin:0;Margin:0;font-family:Albert Sans,BlinkMacSystemFont,Segoe UI,Helvetica Neue,Arial,sans-serif;line-height:18px;font-weight:500;font-style:normal;font-size:12px;text-decoration:none;text-transform:none;direction:ltr;color:#84828E;text-align:center;mso-line-height-rule:exactly;mso-text-raise:2px;">© ${new Date().getFullYear()} SOFIMED. Tous droits réservés. La puissance derrière votre processus.</p></td></tr></table>
</td></tr></table>
</td></tr></table></td></tr></table>
</td></tr></table>
</td></tr><tr><td><div class="t40" style="mso-line-height-rule:exactly;mso-line-height-alt:70px;line-height:70px;font-size:1px;display:block;">&nbsp;&nbsp;</div></td></tr></table></td></tr></table></div><div class="gmail-fix" style="display: none; white-space: nowrap; font: 15px courier; line-height: 0;">&nbsp; &nbsp; &nbsp; &nbsp; &nbsp; &nbsp; &nbsp; &nbsp; &nbsp; &nbsp; &nbsp; &nbsp; &nbsp; &nbsp; &nbsp; &nbsp; &nbsp; &nbsp; &nbsp; &nbsp; &nbsp; &nbsp; &nbsp; &nbsp; &nbsp; &nbsp; &nbsp; &nbsp; &nbsp; &nbsp;</div></body>
</html>`
}

/**
 * Helper to escape HTML in text
 */
function escapeHtml(text: string): string {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#039;')
}

export function getTicketResolutionConfirmedAdminEmail(data: {
  ticketNumber: string
  title: string
  ownerName: string
  confirmedAt: string
  ticketId: string
}): string {
  const formattedDate = new Intl.DateTimeFormat('fr-FR', {
    dateStyle: 'long',
    timeStyle: 'short',
    timeZone: 'Europe/Paris',
  }).format(new Date(data.confirmedAt))
  const detailsHtml = `<tr><td align="left">
<table cellpadding="0" cellspacing="0" style="Margin-left:0;Margin-right:auto;width:100%;"><tr><td width="320" style="width:320px;">
<table cellpadding="0" cellspacing="0" width="100%" style="width:100%;background-color:#F8F9FA;border:1px solid #E5E7EB;border-radius:12px;overflow:hidden;"><tr><td style="padding:24px;">
<table cellpadding="0" cellspacing="0" width="100%" style="width:100%;">
<tr><td style="padding-bottom:16px;border-bottom:1px solid #E5E7EB;"><p style="margin:0;font-family:Inter,BlinkMacSystemFont,Segoe UI,Helvetica Neue,Arial,sans-serif;font-size:12px;color:#6B7280;text-transform:uppercase;">Numéro de ticket</p><p style="margin:4px 0 0;font-family:Inter,BlinkMacSystemFont,Segoe UI,Helvetica Neue,Arial,sans-serif;font-size:16px;font-weight:600;color:#111111;">${escapeHtml(data.ticketNumber)}</p></td></tr>
<tr><td style="padding-top:16px;padding-bottom:16px;border-bottom:1px solid #E5E7EB;"><p style="margin:0;font-family:Inter,BlinkMacSystemFont,Segoe UI,Helvetica Neue,Arial,sans-serif;font-size:12px;color:#6B7280;text-transform:uppercase;">Titre</p><p style="margin:4px 0 0;font-family:Inter,BlinkMacSystemFont,Segoe UI,Helvetica Neue,Arial,sans-serif;font-size:15px;color:#111111;">${escapeHtml(data.title)}</p></td></tr>
<tr><td style="padding-top:16px;padding-bottom:16px;border-bottom:1px solid #E5E7EB;"><p style="margin:0;font-family:Inter,BlinkMacSystemFont,Segoe UI,Helvetica Neue,Arial,sans-serif;font-size:12px;color:#6B7280;text-transform:uppercase;">Utilisateur</p><p style="margin:4px 0 0;font-family:Inter,BlinkMacSystemFont,Segoe UI,Helvetica Neue,Arial,sans-serif;font-size:15px;color:#111111;">${escapeHtml(data.ownerName)}</p></td></tr>
<tr><td style="padding-top:16px;"><p style="margin:0;font-family:Inter,BlinkMacSystemFont,Segoe UI,Helvetica Neue,Arial,sans-serif;font-size:12px;color:#6B7280;text-transform:uppercase;">Date de validation</p><p style="margin:4px 0 0;font-family:Inter,BlinkMacSystemFont,Segoe UI,Helvetica Neue,Arial,sans-serif;font-size:15px;color:#111111;">${escapeHtml(formattedDate)}</p></td></tr>
</table>
</td></tr></table>
</td></tr></table>
</td></tr>`

  return getEmailWrapper(
    'Confirmation de résolution du ticket',
    `${escapeHtml(data.ownerName)} a confirmé la résolution du ticket.`,
    detailsHtml,
    'Voir le ticket',
    `${getBaseUrl()}/dashboard/tickets/${encodeURIComponent(data.ticketId)}`,
    'Vous recevez cet email car vous êtes administrateur du système de tickets SOFIMED.',
  )
}

/**
 * Template for ticket created notification (sent to admins)
 */
export function getTicketCreatedAdminEmail(data: {
  ticketNumber: string
  title: string
  ownerName: string
  ownerEmail: string
  ticketId: string
}): string {
  const ticketUrl = `${getBaseUrl()}/dashboard/tickets/${data.ticketId}`
  
  const title = 'Nouveau ticket créé'
  const description = `Un nouveau ticket a été créé dans le système.`
  
  const detailsHtml = `<tr><td align="left">
<table cellpadding="0" cellspacing="0" style="Margin-left:0;Margin-right:auto;width:100%;"><tr><td width="320" style="width:320px;">
<table cellpadding="0" cellspacing="0" width="100%" style="width:100%;background-color:#F8F9FA;border:1px solid #E5E7EB;border-radius:12px;overflow:hidden;"><tr><td style="padding:24px;">
<table cellpadding="0" cellspacing="0" width="100%" style="width:100%;">
<tr><td style="padding-bottom:16px;border-bottom:1px solid #E5E7EB;"><table cellpadding="0" cellspacing="0" width="100%"><tr><td style="padding:0;"><p style="margin:0;Margin:0;font-family:Inter,BlinkMacSystemFont,Segoe UI,Helvetica Neue,Arial,sans-serif;line-height:16px;font-weight:500;font-size:12px;color:#6B7280;text-transform:uppercase;letter-spacing:0.5px;">Numéro de ticket</p></td></tr><tr><td style="padding:4px 0 0 0;"><p style="margin:0;Margin:0;font-family:Inter,BlinkMacSystemFont,Segoe UI,Helvetica Neue,Arial,sans-serif;line-height:22px;font-weight:600;font-size:16px;color:#111111;">${escapeHtml(data.ticketNumber)}</p></td></tr></table></td></tr>
<tr><td style="padding-top:16px;padding-bottom:16px;border-bottom:1px solid #E5E7EB;"><table cellpadding="0" cellspacing="0" width="100%"><tr><td style="padding:0;"><p style="margin:0;Margin:0;font-family:Inter,BlinkMacSystemFont,Segoe UI,Helvetica Neue,Arial,sans-serif;line-height:16px;font-weight:500;font-size:12px;color:#6B7280;text-transform:uppercase;letter-spacing:0.5px;">Titre</p></td></tr><tr><td style="padding:4px 0 0 0;"><p style="margin:0;Margin:0;font-family:Inter,BlinkMacSystemFont,Segoe UI,Helvetica Neue,Arial,sans-serif;line-height:22px;font-weight:500;font-size:15px;color:#111111;">${escapeHtml(data.title)}</p></td></tr></table></td></tr>
<tr><td style="padding-top:16px;"><table cellpadding="0" cellspacing="0" width="100%"><tr><td style="padding:0;"><p style="margin:0;Margin:0;font-family:Inter,BlinkMacSystemFont,Segoe UI,Helvetica Neue,Arial,sans-serif;line-height:16px;font-weight:500;font-size:12px;color:#6B7280;text-transform:uppercase;letter-spacing:0.5px;">Propriétaire</p></td></tr><tr><td style="padding:4px 0 0 0;"><p style="margin:0;Margin:0;font-family:Inter,BlinkMacSystemFont,Segoe UI,Helvetica Neue,Arial,sans-serif;line-height:22px;font-weight:500;font-size:15px;color:#111111;">${escapeHtml(data.ownerName)}</p><p style="margin:4px 0 0 0;Margin:0;font-family:Inter,BlinkMacSystemFont,Segoe UI,Helvetica Neue,Arial,sans-serif;line-height:18px;font-weight:400;font-size:14px;color:#6B7280;">${escapeHtml(data.ownerEmail)}</p></td></tr></table></td></tr>
</table>
</td></tr></table>
</td></tr></table>
</td></tr>`
  
  const buttonText = 'Voir le ticket'
  const footerText = `Vous recevez cet email car vous êtes administrateur du système de tickets SOFIMED.`
  
  return getEmailWrapper(title, description, detailsHtml, buttonText, ticketUrl, footerText)
}

/**
 * Template for ticket created notification (sent to creator)
 */
export function getTicketCreatedCreatorEmail(data: {
  ticketNumber: string
  title: string
  ticketId: string
}): string {
  const ticketUrl = `${getBaseUrl()}/dashboard/tickets/${data.ticketId}`
  
  const title = 'Bonjour 👋'
  const description = `Votre ticket a été créé avec succès ! 🎉 Notre équipe a été notifiée et vous contactera bientôt.`
  
  const detailsHtml = `<tr><td align="left">
<table cellpadding="0" cellspacing="0" style="Margin-left:0;Margin-right:auto;width:100%;"><tr><td width="320" style="width:320px;">
<table cellpadding="0" cellspacing="0" width="100%" style="width:100%;background-color:#F8F9FA;border:1px solid #E5E7EB;border-radius:12px;overflow:hidden;"><tr><td style="padding:24px;">
<table cellpadding="0" cellspacing="0" width="100%" style="width:100%;">
<tr><td style="padding-bottom:16px;border-bottom:1px solid #E5E7EB;"><table cellpadding="0" cellspacing="0" width="100%"><tr><td style="padding:0;"><p style="margin:0;Margin:0;font-family:Inter,BlinkMacSystemFont,Segoe UI,Helvetica Neue,Arial,sans-serif;line-height:16px;font-weight:500;font-size:12px;color:#6B7280;text-transform:uppercase;letter-spacing:0.5px;">Numéro de ticket</p></td></tr><tr><td style="padding:4px 0 0 0;"><p style="margin:0;Margin:0;font-family:Inter,BlinkMacSystemFont,Segoe UI,Helvetica Neue,Arial,sans-serif;line-height:22px;font-weight:600;font-size:16px;color:#111111;">${escapeHtml(data.ticketNumber)}</p></td></tr></table></td></tr>
<tr><td style="padding-top:16px;"><table cellpadding="0" cellspacing="0" width="100%"><tr><td style="padding:0;"><p style="margin:0;Margin:0;font-family:Inter,BlinkMacSystemFont,Segoe UI,Helvetica Neue,Arial,sans-serif;line-height:16px;font-weight:500;font-size:12px;color:#6B7280;text-transform:uppercase;letter-spacing:0.5px;">Titre</p></td></tr><tr><td style="padding:4px 0 0 0;"><p style="margin:0;Margin:0;font-family:Inter,BlinkMacSystemFont,Segoe UI,Helvetica Neue,Arial,sans-serif;line-height:22px;font-weight:500;font-size:15px;color:#111111;">${escapeHtml(data.title)}</p></td></tr></table></td></tr>
</table>
</td></tr></table>
</td></tr></table>
</td></tr>`
  
  const buttonText = 'Voir mon ticket'
  const footerText = `Vous recevez cet email car vous avez créé ce ticket dans le système SOFIMED.`
  
  return getEmailWrapper(title, description, detailsHtml, buttonText, ticketUrl, footerText)
}

/**
 * Template for participant added notification
 */
export function getParticipantAddedEmail(data: {
  ticketNumber: string
  title: string
  ownerName: string
  addedBy: string
  ticketId: string
}): string {
  const ticketUrl = `${getBaseUrl()}/dashboard/tickets/${data.ticketId}`
  
  const title = 'Bonjour 👋'
  const description = `Vous avez été ajouté en tant que participant au ticket suivant.`
  
  const detailsHtml = `<tr><td align="left">
<table cellpadding="0" cellspacing="0" style="Margin-left:0;Margin-right:auto;width:100%;"><tr><td width="320" style="width:320px;">
<table cellpadding="0" cellspacing="0" width="100%" style="width:100%;background-color:#F8F9FA;border:1px solid #E5E7EB;border-radius:12px;overflow:hidden;"><tr><td style="padding:24px;">
<table cellpadding="0" cellspacing="0" width="100%" style="width:100%;">
<tr><td style="padding-bottom:16px;border-bottom:1px solid #E5E7EB;"><table cellpadding="0" cellspacing="0" width="100%"><tr><td style="padding:0;"><p style="margin:0;Margin:0;font-family:Inter,BlinkMacSystemFont,Segoe UI,Helvetica Neue,Arial,sans-serif;line-height:16px;font-weight:500;font-size:12px;color:#6B7280;text-transform:uppercase;letter-spacing:0.5px;">Numéro de ticket</p></td></tr><tr><td style="padding:4px 0 0 0;"><p style="margin:0;Margin:0;font-family:Inter,BlinkMacSystemFont,Segoe UI,Helvetica Neue,Arial,sans-serif;line-height:22px;font-weight:600;font-size:16px;color:#111111;">${escapeHtml(data.ticketNumber)}</p></td></tr></table></td></tr>
<tr><td style="padding-top:16px;padding-bottom:16px;border-bottom:1px solid #E5E7EB;"><table cellpadding="0" cellspacing="0" width="100%"><tr><td style="padding:0;"><p style="margin:0;Margin:0;font-family:Inter,BlinkMacSystemFont,Segoe UI,Helvetica Neue,Arial,sans-serif;line-height:16px;font-weight:500;font-size:12px;color:#6B7280;text-transform:uppercase;letter-spacing:0.5px;">Titre</p></td></tr><tr><td style="padding:4px 0 0 0;"><p style="margin:0;Margin:0;font-family:Inter,BlinkMacSystemFont,Segoe UI,Helvetica Neue,Arial,sans-serif;line-height:22px;font-weight:500;font-size:15px;color:#111111;">${escapeHtml(data.title)}</p></td></tr></table></td></tr>
<tr><td style="padding-top:16px;padding-bottom:16px;border-bottom:1px solid #E5E7EB;"><table cellpadding="0" cellspacing="0" width="100%"><tr><td style="padding:0;"><p style="margin:0;Margin:0;font-family:Inter,BlinkMacSystemFont,Segoe UI,Helvetica Neue,Arial,sans-serif;line-height:16px;font-weight:500;font-size:12px;color:#6B7280;text-transform:uppercase;letter-spacing:0.5px;">Propriétaire</p></td></tr><tr><td style="padding:4px 0 0 0;"><p style="margin:0;Margin:0;font-family:Inter,BlinkMacSystemFont,Segoe UI,Helvetica Neue,Arial,sans-serif;line-height:22px;font-weight:500;font-size:15px;color:#111111;">${escapeHtml(data.ownerName)}</p></td></tr></table></td></tr>
<tr><td style="padding-top:16px;"><table cellpadding="0" cellspacing="0" width="100%"><tr><td style="padding:0;"><p style="margin:0;Margin:0;font-family:Inter,BlinkMacSystemFont,Segoe UI,Helvetica Neue,Arial,sans-serif;line-height:16px;font-weight:500;font-size:12px;color:#6B7280;text-transform:uppercase;letter-spacing:0.5px;">Ajouté par</p></td></tr><tr><td style="padding:4px 0 0 0;"><p style="margin:0;Margin:0;font-family:Inter,BlinkMacSystemFont,Segoe UI,Helvetica Neue,Arial,sans-serif;line-height:22px;font-weight:500;font-size:15px;color:#111111;">${escapeHtml(data.addedBy)}</p></td></tr></table></td></tr>
</table>
</td></tr></table>
</td></tr></table>
</td></tr>`
  
  const buttonText = 'Voir le ticket'
  const footerText = `Vous recevez cet email car vous avez été ajouté comme participant à ce ticket dans le système SOFIMED.`
  
  return getEmailWrapper(title, description, detailsHtml, buttonText, ticketUrl, footerText)
}
