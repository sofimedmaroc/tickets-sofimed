# Document Generation Guide

## Overview
The system now supports multiple document generation formats for equipment reports. You can choose between **PDF** and **DOCX** formats, each with different template approaches.

## Available Options

### 1. PDF Generation (HTML Template-Based) ✅ **RECOMMENDED**

**How it works:**
- Uses HTML templates with placeholders
- Converts to PDF using Puppeteer
- Supports custom styling and layout
- Templates can be stored in Supabase Storage or locally

**Benefits:**
- ✅ Full control over design and styling
- ✅ Easy to customize with CSS
- ✅ Professional-looking output
- ✅ Template versioning in Supabase Storage
- ✅ Fallback system if template is missing

**Template Storage:**
- **Supabase Storage**: `assets/templates/equipment-report-template.html`
- **Local File**: `public/templates/equipment-report-template.html`

**Available Placeholders:**
```html
{{USER_NAME}} - User's full name
{{USER_DEPARTMENT}} - User's department
{{USER_ROLE}} - User's role/function
{{USER_EMAIL}} - User's email
{{EQUIPMENT_NAME}} - Equipment model name
{{EQUIPMENT_SERIAL}} - Serial number/IMEI
{{EQUIPMENT_MODEL}} - Model number/reference
{{ASSIGNMENT_DATE}} - Assignment date
{{SCREEN_PROBLEM}} - Screen issues
{{KEYBOARD_PROBLEM}} - Keyboard issues
{{MOUSE_PROBLEM}} - Mouse issues
{{LOSS_PROBLEM}} - Loss problems
{{THEFT_PROBLEM}} - Theft problems
{{MOTHERBOARD_PROBLEM}} - Motherboard issues
{{OTHER_PROBLEM}} - Other problems
{{COMMENTS}} - General comments
{{REPORT_DATE}} - Report generation date
{{CURRENT_DATE}} - Current date
{{LOGO_PLACEHOLDER}} - Company logo (auto-handled)
```

### 2. DOCX Generation (Programmatic) ✅ **NEW**

**How it works:**
- Generates Word documents programmatically using the `docx` library
- Creates structured documents with tables and formatting
- No template files needed - everything is generated in code

**Benefits:**
- ✅ Native Word document format
- ✅ Easy to edit in Microsoft Word
- ✅ Professional table layouts
- ✅ No template management required
- ✅ Consistent formatting

**Features:**
- Structured tables for data presentation
- Professional formatting with headers and sections
- Automatic date formatting
- Clean, readable layout

## How to Use

### In the Application

1. **Navigate to**: `/dashboard/stock/assignments`
2. **Click**: "Générer Rapport" button
3. **Select**: User and equipment
4. **Fill in**: Problem details and comments
5. **Choose format**:
   - **Blue button**: Generate PDF (HTML template-based)
   - **Green button**: Generate DOCX (programmatic)

### API Endpoints

**PDF Generation:**
```
POST /api/generate-equipment-report-pdf
```

**DOCX Generation:**
```
POST /api/generate-equipment-report-docx
```

Both endpoints accept the same payload:
```json
{
  "user": {
    "id": "user_id",
    "full_name": "John Doe",
    "department": "IT",
    "role": "Developer",
    "email": "john@example.com",
    "subsidiary": "Company Name"
  },
  "assignment": {
    "id": "assignment_id",
    "model_name": "HP Laptop",
    "serial_number": "HP123456",
    "model_number": "HP-PRO-BOOK",
    "assigned_date": "2024-01-01"
  },
  "problems": {
    "screen_problem": "Cracked screen",
    "keyboard_problem": "",
    "mouse_problem": "",
    "loss_problem": "",
    "theft_problem": "",
    "motherboard_problem": "",
    "other_problem": "",
    "comments": "Screen needs replacement"
  },
  "report_date": "2024-01-15T10:00:00Z"
}
```

## Template Customization

### For PDF (HTML Template)

1. **Create your template** with placeholders
2. **Upload to Supabase Storage**:
   - Bucket: `assets`
   - Path: `templates/equipment-report-template.html`
3. **Or place locally**: `public/templates/equipment-report-template.html`

Example template structure:
```html
<!DOCTYPE html>
<html lang="fr">
<head>
  <meta charset="UTF-8">
  <title>Rapport Équipement</title>
  <style>
    /* Your custom CSS */
    body { font-family: Arial, sans-serif; }
    .header { text-align: center; }
    .section { margin: 20px 0; }
  </style>
</head>
<body>
  <div class="header">
    <h1>CONVENTION RELATIVE À L'ETAT DES LIEU DU MATÉRIEL DE TRAVAIL</h1>
    <p>Date: {{REPORT_DATE}}</p>
  </div>
  
  <div class="section">
    <h2>Information personnelle</h2>
    <p><strong>Nom:</strong> {{USER_NAME}}</p>
    <p><strong>Département:</strong> {{USER_DEPARTMENT}}</p>
    <p><strong>Fonction:</strong> {{USER_ROLE}}</p>
  </div>
  
  <div class="section">
    <h2>Matériel</h2>
    <p><strong>Équipement:</strong> {{EQUIPMENT_NAME}}</p>
    <p><strong>Série:</strong> {{EQUIPMENT_SERIAL}}</p>
  </div>
  
  <div class="section">
    <h2>Problèmes</h2>
    <p><strong>Écran:</strong> {{SCREEN_PROBLEM}}</p>
    <p><strong>Autre:</strong> {{OTHER_PROBLEM}}</p>
  </div>
  
  <div class="section">
    <h2>Commentaires</h2>
    <p>{{COMMENTS}}</p>
  </div>
</body>
</html>
```

### For DOCX (Programmatic)

The DOCX generation is handled entirely in code. To customize:

1. **Edit**: `app/api/generate-equipment-report-docx/route.ts`
2. **Modify**: The `generateDOCX` function
3. **Add/remove**: Sections, tables, or formatting as needed

## Storage and Logging

Both formats:
- ✅ Upload generated files to Supabase Storage
- ✅ Log report details to `system_logs` table
- ✅ Provide immediate download
- ✅ Store public URLs for later access

## Recommendations

### Choose PDF if you want:
- **Custom design** with full CSS control
- **Template versioning** in Supabase Storage
- **Professional layouts** with custom styling
- **Easy template updates** without code changes

### Choose DOCX if you want:
- **Native Word format** for easy editing
- **No template management** required
- **Consistent formatting** across all reports
- **Simple, clean layout** with tables

## Setup Requirements

### For PDF Generation:
- ✅ Puppeteer (already installed)
- ✅ HTML template file
- ✅ Supabase Storage bucket `assets`

### For DOCX Generation:
- ✅ `docx` library (already installed)
- ✅ No additional setup required

## Troubleshooting

### PDF Generation Issues:
1. **Check template file** exists in correct location
2. **Verify placeholders** are correctly formatted
3. **Check Supabase Storage** bucket permissions
4. **Review console logs** for detailed error messages

### DOCX Generation Issues:
1. **Check `docx` library** is properly installed
2. **Verify data structure** matches expected format
3. **Review API response** for error details

Both systems include comprehensive error handling and logging for easy debugging. 