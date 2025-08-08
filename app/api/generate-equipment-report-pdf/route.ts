import { NextRequest, NextResponse } from 'next/server'
import puppeteer from 'puppeteer'

interface FormData {
  userName?: string
  userDepartment?: string
  userRole?: string
  userEmail?: string
  equipmentName?: string
  equipmentSerial?: string
  assignmentDate?: string
  equipmentModel?: string
  screenProblem?: string
  keyboardProblem?: string
  mouseProblem?: string
  lossProblem?: string
  theftProblem?: string
  motherboardProblem?: string
  otherProblem?: string
  comments?: string
  currentDate?: string
}

export async function POST(request: NextRequest) {
  try {
    const data: FormData = await request.json()
    
    // Create HTML content for the PDF
    const htmlContent = `
      <!DOCTYPE html>
      <html>
      <head>
        <meta charset="UTF-8">
        <title>Rapport d'équipement</title>
        <style>
          @page {
            size: A4;
            margin: 10mm 12mm 10mm 12mm;
          }
          
          body {
            font-family: Arial, sans-serif;
            font-size: 10px;
            line-height: 1.3;
            margin: 0;
            padding: 0;
            color: #000;
            width: 100%;
            max-width: 100%;
            box-sizing: border-box;
          }
          
          .container {
            width: 100%;
            max-width: 100%;
            margin: 0 auto;
          }
          
          .header {
            display: flex;
            border: 1px solid #000;
            margin-bottom: 15px;
            height: 60px;
            width: 100%;
          }
          
          .logo-section {
            width: 25%;
            border-right: 1px solid #000;
            padding: 6px;
            display: flex;
            align-items: center;
            justify-content: center;
          }
          
          .title-section {
            flex: 1;
            padding: 6px;
            display: flex;
            align-items: center;
            justify-content: center;
            text-align: center;
          }
          
          .title {
            font-size: 12px;
            font-weight: bold;
            line-height: 1.1;
          }
          
          .info-section {
            width: 20%;
            border-left: 1px solid #000;
            padding: 6px;
            display: flex;
            flex-direction: column;
            justify-content: center;
          }
          
          .info-text {
            font-size: 8px;
            line-height: 1.2;
            margin: 1px 0;
          }
          
          .section-title {
            font-size: 11px;
            font-weight: bold;
            background-color: #e6f3ff;
            padding: 5px 8px;
            margin-bottom: 8px;
            border-bottom: 1px solid #000;
          }
          
          .table {
            width: 100%;
            border: 1px solid #000;
            margin-bottom: 12px;
            border-collapse: collapse;
            table-layout: fixed;
          }
          
          .table-row {
            border-bottom: 1px solid #000;
            min-height: 24px;
          }
          
          .table-row:last-child {
            border-bottom: none;
          }
          
          .table-cell-label {
            padding: 4px 6px;
            border-right: 1px solid #000;
            width: 35%;
            font-weight: bold;
            vertical-align: middle;
            word-wrap: break-word;
            font-size: 10px;
          }
          
          .table-cell-value {
            padding: 4px 6px;
            width: 65%;
            vertical-align: middle;
            word-wrap: break-word;
            font-size: 10px;
          }
          
          .comments-box {
            border: 1px solid #000;
            padding: 8px;
            min-height: 50px;
            margin-bottom: 12px;
            width: 100%;
            box-sizing: border-box;
            font-size: 10px;
          }
          
          .footer {
            margin-top: 12px;
            text-align: right;
            font-size: 8px;
          }
          
          .signature-section {
            display: flex;
            justify-content: space-between;
            margin-top: 15px;
            gap: 20px;
          }
          
          .signature-box {
            width: 45%;
          }
          
          .signature-line {
            border-bottom: 1px solid #000;
            height: 20px;
            margin-top: 6px;
          }
          
          .underline {
            text-decoration: underline;
          }
          
          .bold {
            font-weight: bold;
          }
          
          .small {
            font-size: 7px;
          }
          
          .empty-field {
            color: #666;
            font-style: italic;
          }
          
          /* Prevent page breaks */
          .table-row {
            page-break-inside: avoid;
          }
          
          .section-title {
            page-break-after: avoid;
          }
        </style>
      </head>
      <body>
        <div class="container">
          <!-- Header -->
          <div class="header">
            <div class="logo-section">
              <div class="info-text">[LOGO]</div>
            </div>
            <div class="title-section">
              <div class="title">
                CONVENTION RELATIVE À L'ÉTAT DES LIEU<br>
                DU MATÉRIEL DE TRAVAIL
              </div>
            </div>
            <div class="info-section">
              <div class="info-text">Code : RH05</div>
              <div class="info-text">Version : A</div>
              <div class="info-text">Date :</div>
              <div class="info-text">${data.currentDate || 'DATE'}</div>
            </div>
          </div>

          <!-- Personal Information Section -->
          <div class="section-title">
            Information <span class="underline">personnelle</span>
          </div>
          <table class="table">
            <tr class="table-row">
              <td class="table-cell-label">
                <span class="underline">Nom & Prénom</span> :
              </td>
              <td class="table-cell-value">
                ${data.userName || '<span class="empty-field">Nom & Prénom</span>'}
              </td>
            </tr>
            <tr class="table-row">
              <td class="table-cell-label">
                Département :
              </td>
              <td class="table-cell-value">
                ${data.userDepartment || '<span class="empty-field">Département</span>'}
              </td>
            </tr>
            <tr class="table-row">
              <td class="table-cell-label">
                <span class="underline">Fonction</span> :
              </td>
              <td class="table-cell-value">
                ${data.userRole || '<span class="empty-field">Fonction</span>'}
              </td>
            </tr>
            <tr class="table-row">
              <td class="table-cell-label">
                Numéro tél :
              </td>
              <td class="table-cell-value">
                ${data.userEmail || '<span class="empty-field">Numéro tél</span>'}
              </td>
            </tr>
          </table>

          <!-- Equipment Information Section -->
          <div class="section-title">Information sur le matériel:</div>
          <table class="table">
            <tr class="table-row">
              <td class="table-cell-label">
                Matériel :
              </td>
              <td class="table-cell-value">
                ${data.equipmentName || '<span class="empty-field">Matériel</span>'}
              </td>
            </tr>
            <tr class="table-row">
              <td class="table-cell-label">
                N° <span class="underline">série</span> / <span class="underline">IMEI</span> :
              </td>
              <td class="table-cell-value">
                ${data.equipmentSerial || '<span class="empty-field">N° série / IMEI</span>'}
              </td>
            </tr>
            <tr class="table-row">
              <td class="table-cell-label">
                Date de mise en <span class="underline">fonction</span> :
              </td>
              <td class="table-cell-value">
                ${data.assignmentDate || '<span class="empty-field">Date de mise en fonction</span>'}
              </td>
            </tr>
            <tr class="table-row">
              <td class="table-cell-label">
                Référence <span class="underline">internet</span> :
              </td>
              <td class="table-cell-value">
                ${data.equipmentModel || '<span class="empty-field">Référence internet</span>'}
              </td>
            </tr>
          </table>

          <!-- Problems Section -->
          <div class="section-title">
            <span class="underline">Problème</span> <span class="underline">détecté</span> sur le matériel
          </div>
          <table class="table">
            <tr class="table-row">
              <td class="table-cell-label">
                Écran :
              </td>
              <td class="table-cell-value">
                ${data.screenProblem || '<span class="empty-field">Écran</span>'}
              </td>
            </tr>
            <tr class="table-row">
              <td class="table-cell-label">
                Clavier :
              </td>
              <td class="table-cell-value">
                ${data.keyboardProblem || '<span class="empty-field">Clavier</span>'}
              </td>
            </tr>
            <tr class="table-row">
              <td class="table-cell-label">
                <span class="underline">Souris</span> :
              </td>
              <td class="table-cell-value">
                ${data.mouseProblem || '<span class="empty-field">Souris</span>'}
              </td>
            </tr>
            <tr class="table-row">
              <td class="table-cell-label">
                <span class="underline">Perte</span> :
              </td>
              <td class="table-cell-value">
                ${data.lossProblem || '<span class="empty-field">Perte</span>'}
              </td>
            </tr>
            <tr class="table-row">
              <td class="table-cell-label">
                Vole :
              </td>
              <td class="table-cell-value">
                ${data.theftProblem || '<span class="empty-field">Vole</span>'}
              </td>
            </tr>
            <tr class="table-row">
              <td class="table-cell-label">
                Carte mère :
              </td>
              <td class="table-cell-value">
                ${data.motherboardProblem || '<span class="empty-field">Carte mère</span>'}
              </td>
            </tr>
            <tr class="table-row">
              <td class="table-cell-label">
                Autre :
              </td>
              <td class="table-cell-value">
                ${data.otherProblem || '<span class="empty-field">Autre</span>'}
              </td>
            </tr>
          </table>

          <!-- Comments Section -->
          <div class="section-title">
            <span class="underline">Commentaires</span>
          </div>
          <div class="comments-box">
            ${data.comments || '<span class="empty-field">Commentaires</span>'}
          </div>

          <!-- Footer -->
          <div class="footer">
            <div class="small">
              Fait à Casablanca, le ${data.currentDate || 'DATE'}
            </div>
          </div>

          <!-- Signatures -->
          <div class="signature-section">
            <div class="signature-box">
              <div class="bold">
                L'<span class="underline">employeur</span>,
              </div>
              <div class="small">
                (précédé de la mention manuscrite "lu et approuvé").
              </div>
              <div class="signature-line"></div>
            </div>
            <div class="signature-box">
              <div class="bold">
                Le <span class="underline">responsable</span>.
              </div>
              <div class="signature-line"></div>
            </div>
          </div>
        </div>
      </body>
      </html>
    `

    // Launch Puppeteer
    const browser = await puppeteer.launch({
      headless: true,
      args: ['--no-sandbox', '--disable-setuid-sandbox']
    })
    
    const page = await browser.newPage()
    
    // Set content and wait for it to load
    await page.setContent(htmlContent, { waitUntil: 'networkidle0' })
    
    // Generate PDF with proper A4 settings
    const pdfBuffer = await page.pdf({
      format: 'A4',
      printBackground: true,
      margin: {
        top: '10mm',
        right: '12mm',
        bottom: '10mm',
        left: '12mm'
      },
      preferCSSPageSize: true
    })
    
    await browser.close()
    
    // Generate filename
    const user = data.userName?.replace(/\s+/g, '_') || 'Unknown'
    const equipment = data.equipmentName?.replace(/\s+/g, '_') || 'Unknown'
    const date = new Date().toISOString().split('T')[0]
    const filename = `Rapport_${user}_${equipment}_${date}.pdf`
    
    // Return PDF as response
    return new NextResponse(pdfBuffer, {
      headers: {
        'Content-Type': 'application/pdf',
        'Content-Disposition': `attachment; filename="${filename}"`,
        'Content-Length': pdfBuffer.length.toString(),
      },
    })
    
  } catch (error) {
    console.error('Error generating PDF:', error)
    return NextResponse.json(
      { error: 'Failed to generate PDF' },
      { status: 500 }
    )
  }
}
