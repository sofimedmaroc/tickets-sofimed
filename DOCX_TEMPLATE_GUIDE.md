# DOCX Template Guide - Native Word Document Templates

## 🎉 **NEW: Native Word Document Templates**

The system now supports **native Word document templates** using `docxtemplater`. This is the **BEST approach** for professional document generation!

## ✅ **Why This is Better**

- **Perfect Word formatting** - No HTML conversion issues
- **Native Word templates** - Create in Word, use as-is
- **Professional layout** - Tables, headers, footers, etc. work perfectly
- **Easy template management** - Just upload a .docx file
- **Better placeholders** - Use `{USER_NAME}` instead of `{{USER_NAME}}`

## 📝 **How to Create Your Template**

### **Step 1: Create in Microsoft Word**

1. **Open Microsoft Word**
2. **Create your document** with the exact layout you want
3. **Use these placeholders** in your document:

### **Use `{PLACEHOLDER}` format (NOT `{{}}` or `${}`)**

Replace the actual text with these placeholders:

```
{USER_NAME} - Instead of "John Doe"
{USER_DEPARTMENT} - Instead of "IT Department"  
{USER_ROLE} - Instead of "Developer"
{USER_EMAIL} - Instead of "john@example.com"

{EQUIPMENT_NAME} - Instead of "HP Laptop"
{EQUIPMENT_SERIAL} - Instead of "HP123456"
{EQUIPMENT_MODEL} - Instead of "HP-PRO-BOOK"
{ASSIGNMENT_DATE} - Instead of "15/01/2024"

{SCREEN_PROBLEM} - Instead of "Cracked screen"
{KEYBOARD_PROBLEM} - Instead of "Missing keys"
{MOUSE_PROBLEM} - Instead of "Not working"
{LOSS_PROBLEM} - Instead of "Lost"
{THEFT_PROBLEM} - Instead of "Stolen"
{MOTHERBOARD_PROBLEM} - Instead of "Damaged"
{OTHER_PROBLEM} - Instead of "Other issues"
{COMMENTS} - Instead of "General comments"

{REPORT_DATE} - Instead of "15/01/2024"
{CURRENT_DATE} - Instead of "15/01/2024"
```

### **Step 2: Save as DOCX**

1. **File → Save As**
2. **Choose "Word Document (.docx)"**
3. **Save the file** as `equipment-template.docx`

### **Step 3: Upload to Supabase Storage**

1. **Go to your Supabase Dashboard**
2. **Storage → assets bucket**
3. **Create folder**: `templates`
4. **Upload**: `equipment-template.docx` to `assets/templates/`

## 🎨 **Template Design Tips**

### **Professional Layout Example**

```
┌─────────────────────────────────────────────────────────┐
│                    [LOGO PLACEHOLDER]                   │
│                                                         │
│        CONVENTION RELATIVE À L'ETAT DES LIEU           │
│           DU MATÉRIEL DE TRAVAIL                        │
│                                                         │
│                    Fiche d'observation                  │
│                                                         │
│  Code: RH05    Version: A    Date: {REPORT_DATE}       │
└─────────────────────────────────────────────────────────┘

Information personnelle
───────────────────────
Nom & Prénom : {USER_NAME}
Département : {USER_DEPARTMENT}
Fonction : {USER_ROLE}
Numero tél : {USER_EMAIL}

Information sur le matériel
──────────────────────────
Matériel : {EQUIPMENT_NAME}
N° serie / IMEI : {EQUIPMENT_SERIAL}
Date de mise en fonction : {ASSIGNMENT_DATE}
Référence internet : {EQUIPMENT_MODEL}

Problème détecté sur le matériel
───────────────────────────────
Ecran : {SCREEN_PROBLEM}
Clavier : {KEYBOARD_PROBLEM}
Souris : {MOUSE_PROBLEM}
Perte : {LOSS_PROBLEM}
Vol : {THEFT_PROBLEM}
Carte mère : {MOTHERBOARD_PROBLEM}
Autre : {OTHER_PROBLEM}

Commentaires
────────────
{COMMENTS}

┌─────────────────────────────────────────────────────────┐
│ L'employer,                    Fait à Casablanca, le    │
│ (précédé de la mention        {CURRENT_DATE}            │
│ manuscrite "lu et approuvé")  Le responsable.           │
│                               ───────────────────────   │
│ ───────────────────────                                 │
└─────────────────────────────────────────────────────────┘
```

### **Advanced Features You Can Use**

- **Tables** - Perfect for structured data
- **Headers & Footers** - Professional page layout
- **Images** - Company logos, signatures
- **Formatting** - Bold, italic, colors, fonts
- **Page breaks** - Multi-page documents
- **Borders** - Professional document styling

## 🚀 **How to Use in the Application**

### **Three Generation Options:**

1. **🔵 Blue Button: "Générer PDF"**
   - HTML template-based PDF generation
   - Uses Puppeteer for conversion

2. **🟢 Green Button: "Générer DOCX"**
   - Programmatic DOCX generation
   - Generated entirely in code

3. **🟣 Purple Button: "Template DOCX"** ⭐ **NEW & RECOMMENDED**
   - Native Word template-based generation
   - Uses your uploaded .docx template

### **Steps:**

1. **Navigate to**: `/dashboard/stock/assignments`
2. **Click**: "Générer Rapport"
3. **Select**: User and equipment
4. **Fill in**: Problem details and comments
5. **Choose**: **🟣 "Template DOCX"** for best results

## 📋 **Available Placeholders**

### **User Information**
- `{USER_NAME}` - Full name of the user
- `{USER_DEPARTMENT}` - User's department
- `{USER_ROLE}` - User's role/function
- `{USER_EMAIL}` - User's email

### **Equipment Information**
- `{EQUIPMENT_NAME}` - Equipment model name
- `{EQUIPMENT_SERIAL}` - Serial number/IMEI
- `{EQUIPMENT_MODEL}` - Model number/reference
- `{ASSIGNMENT_DATE}` - Date equipment was assigned

### **Problem Fields**
- `{SCREEN_PROBLEM}` - Screen issues
- `{KEYBOARD_PROBLEM}` - Keyboard issues
- `{MOUSE_PROBLEM}` - Mouse issues
- `{LOSS_PROBLEM}` - Loss problems
- `{THEFT_PROBLEM}` - Theft problems
- `{MOTHERBOARD_PROBLEM}` - Motherboard issues
- `{OTHER_PROBLEM}` - Other problems
- `{COMMENTS}` - General comments

### **Dates and Metadata**
- `{REPORT_DATE}` - Report generation date
- `{CURRENT_DATE}` - Current date

## 🔧 **Template Storage Options**

### **Option A: Supabase Storage (Recommended)**
- Upload to: `assets/templates/equipment-template.docx`
- The system will automatically fetch and use this template

### **Option B: Local File**
- Place in: `public/templates/equipment-template.docx`
- The system will use this as a fallback

## ✅ **Benefits of This Approach**

1. **Perfect Formatting** - Your Word document looks exactly the same
2. **Professional Layout** - Tables, headers, footers all work perfectly
3. **Easy Updates** - Just edit the Word template and re-upload
4. **No Code Changes** - Update templates without touching code
5. **Native Word Features** - Use all Word formatting capabilities

## 🎯 **Recommendations**

### **Use Template DOCX (Purple Button) for:**
- **Professional documents** with complex layouts
- **Company branding** and logos
- **Multi-page reports** with headers/footers
- **Structured data** in tables
- **Consistent formatting** across all reports

### **Use PDF (Blue Button) for:**
- **Custom CSS styling** requirements
- **Web-based templates** with dynamic layouts

### **Use Programmatic DOCX (Green Button) for:**
- **Simple documents** without complex formatting
- **Quick generation** without template management

## 🚀 **Getting Started**

1. **Create your Word template** with `{PLACEHOLDER}` format
2. **Upload to Supabase Storage** in `assets/templates/`
3. **Use the purple "Template DOCX" button**
4. **Enjoy perfect Word documents!**

This approach gives you the best of both worlds: professional Word formatting with automated data insertion! 🎉 