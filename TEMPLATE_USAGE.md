# Template-Based PDF Generation System

## Overview
The PDF generation system now uses a template-based approach where you can store your document template in Supabase Storage or locally, and the system will automatically replace placeholders with actual data.

## How It Works

### 1. Template Storage Options

#### Option A: Supabase Storage (Recommended)
- Upload your template to Supabase Storage bucket `assets`
- Path: `templates/equipment-report-template.html`
- The system will automatically fetch and use this template

#### Option B: Local File
- Place your template in: `public/templates/equipment-report-template.html`
- The system will use this as a fallback if Supabase template is not available

### 2. Template Placeholders

Use these placeholders in your HTML template:

#### User Information
- `{{USER_NAME}}` - Full name of the user
- `{{USER_DEPARTMENT}}` - User's department
- `{{USER_ROLE}}` - User's role/function
- `{{USER_EMAIL}}` - User's email

#### Equipment Information
- `{{EQUIPMENT_NAME}}` - Equipment model name
- `{{EQUIPMENT_SERIAL}}` - Serial number/IMEI
- `{{EQUIPMENT_MODEL}}` - Model number/reference
- `{{ASSIGNMENT_DATE}}` - Date equipment was assigned

#### Problem Fields
- `{{SCREEN_PROBLEM}}` - Screen issues
- `{{KEYBOARD_PROBLEM}}` - Keyboard issues
- `{{MOUSE_PROBLEM}}` - Mouse issues
- `{{LOSS_PROBLEM}}` - Loss problems
- `{{THEFT_PROBLEM}}` - Theft problems
- `{{MOTHERBOARD_PROBLEM}}` - Motherboard issues
- `{{OTHER_PROBLEM}}` - Other problems
- `{{COMMENTS}}` - General comments

#### Dates and Metadata
- `{{REPORT_DATE}}` - Report generation date
- `{{CURRENT_DATE}}` - Current date
- `{{LOGO_PLACEHOLDER}}` - Company logo (automatically handled)

### 3. Example Template Structure

```html
<!DOCTYPE html>
<html lang="fr">
<head>
  <meta charset="UTF-8">
  <title>Rapport Équipement</title>
  <style>
    /* Your custom CSS styles */
  </style>
</head>
<body>
  <div class="header">
    <h1>CONVENTION RELATIVE À L'ETAT DES LIEU DU MATÉRIEL DE TRAVAIL</h1>
    <p>Date: {{REPORT_DATE}}</p>
  </div>
  
  <div class="user-info">
    <p><strong>Nom:</strong> {{USER_NAME}}</p>
    <p><strong>Département:</strong> {{USER_DEPARTMENT}}</p>
    <p><strong>Fonction:</strong> {{USER_ROLE}}</p>
  </div>
  
  <div class="equipment-info">
    <p><strong>Matériel:</strong> {{EQUIPMENT_NAME}}</p>
    <p><strong>Série:</strong> {{EQUIPMENT_SERIAL}}</p>
  </div>
  
  <div class="problems">
    <p><strong>Problème écran:</strong> {{SCREEN_PROBLEM}}</p>
    <p><strong>Autre:</strong> {{OTHER_PROBLEM}}</p>
  </div>
  
  <div class="comments">
    <p><strong>Commentaires:</strong> {{COMMENTS}}</p>
  </div>
  
  <div class="footer">
    <p>Date: {{CURRENT_DATE}}</p>
  </div>
</body>
</html>
```

## Benefits

1. **Easy Maintenance**: Update the template without touching code
2. **Flexible Design**: Full control over HTML/CSS styling
3. **Multiple Templates**: Can support different document types
4. **Version Control**: Templates can be versioned in Supabase Storage
5. **Fallback System**: Always works even if template is missing

## Setup Instructions

1. **Create Supabase Storage Bucket** (if not exists):
   - Go to Supabase Dashboard → Storage
   - Create bucket named `assets`
   - Set as public

2. **Upload Template**:
   - Upload your HTML template to `assets/templates/equipment-report-template.html`
   - Or place it locally in `public/templates/equipment-report-template.html`

3. **Test the System**:
   - Use the equipment report form in the application
   - The system will automatically use your template

## Customization

You can easily customize:
- **Styling**: Modify CSS in the template
- **Layout**: Change HTML structure
- **Fields**: Add/remove placeholders as needed
- **Branding**: Include company logos and colors

The system will automatically replace all placeholders with actual data from the database. 