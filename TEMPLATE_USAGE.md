# Template-Based PDF Generation System

## Overview
The PDF generation system now uses a template-based approach where you can store your document template in Supabase Storage or locally, and the system will automatically replace placeholders with actual data.

## Current Security Model

Template listing, upload, processing, and download require an authenticated,
active administrator or manager. Diagnostic endpoints are administrator-only
and disabled in production. Archived or inactive profiles cannot access these
operations. Generated files are stored under the server's private `temp`
directory and are downloaded through an authenticated API.

### 1. Template Storage Options

Bundled DOCX templates remain in `public/templates` and are blank templates,
not confidential personnel documents. Templates uploaded through the API are
saved outside the public directory in `temp/templates`.

Generated confidential PDFs can be stored in the private Supabase bucket
`private-documents`, under `reports/<uuid>.pdf`. The application refuses to
upload or issue links if the bucket is missing or marked public. A signed
download URL is created only after server-side authorization and expires after
60 seconds. The additive migration also replaces broad report-table read rules
and enables role-gated RLS for report history and attachment metadata.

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

1. Apply `supabase/migrations/20261228100000_create_private_document_storage.sql`
   to a validation Supabase project **after** the Phase 3 user-archive
   migration. This repository change does not apply the migration.

2. Verify in Supabase Storage that `private-documents` is not public and that
   its policies allow only active, non-archived administrators and managers.

3. Use the template management and report features while signed in as an
   authorized administrator or manager.

Existing PDFs previously uploaded to the public `assets/reports/` path remain
public until their storage configuration and objects are reviewed and migrated.
Changing the shared `assets` bucket could also affect ticket attachments and
logos, so this phase does not change it.

## Customization

You can easily customize:
- **Styling**: Modify CSS in the template
- **Layout**: Change HTML structure
- **Fields**: Add/remove placeholders as needed
- **Branding**: Include company logos and colors

The system will automatically replace all placeholders with actual data from the database. 