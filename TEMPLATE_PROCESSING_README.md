# Template Processing System

This system allows you to process DOCX templates and generate PDFs using LibreOffice for conversion.

## API Endpoints

### 1. Upload Template
- **POST** `/api/templates/upload`
- Upload a DOCX template file
- Returns template metadata

### 2. List Templates
- **GET** `/api/templates/list`
- List all available templates
- Returns array of template metadata

### 3. Process Template
- **POST** `/api/templates/process`
- Process a template with data and generate output
- Supports DOCX and PDF output formats
- Returns file metadata for generated files

### 4. Download Generated Files
- **GET** `/api/templates/download/[filename]`
- Download generated DOCX or PDF files
- Prevents directory traversal

### 5. Health Check
- **GET** `/api/templates/health`
- Check service health and LibreOffice availability
- Returns detailed service status

### 6. Debug LibreOffice (NEW)
- **GET** `/api/templates/debug-libreoffice`
- Debug LibreOffice installation and PATH issues
- Returns detailed environment and command test results

## Template Format

Templates should be DOCX files with placeholders in the format:
```
{PLACEHOLDER_NAME}
```

Example placeholders:
- `{USER_NAME}`
- `{USER_DEPARTMENT}`
- `{EQUIPMENT_NAME}`
- `{CURRENT_DATE}`

## Usage Examples

### Process Template and Generate PDF
```javascript
const response = await fetch('/api/templates/process', {
  method: 'POST',
  headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify({
    templateName: 'template.docx',
    data: {
      USER_NAME: 'John Doe',
      USER_DEPARTMENT: 'IT',
      EQUIPMENT_NAME: 'Laptop HP'
    },
    outputFormat: 'pdf'
  })
})
```

## File Structure

```
public/
  templates/          # Template storage
    template.docx
    
temp/
  outputs/           # Generated files
    output-123456.docx
    output-123456.pdf
```

## Deployment with Nixpacks

The `nixpacks.toml` configuration ensures LibreOffice is installed:

```toml
[phases.setup]
nixPkgs = ["libreoffice", "nodejs", "npm"]

[variables]
PATH = "/usr/bin:/usr/local/bin:/opt/libreoffice/program:$PATH"
```

## Troubleshooting

### LibreOffice Not Found Error

If you get "LibreOffice is not installed or not found in PATH", try these steps:

1. **Check the debug endpoint**:
   ```
   GET /api/templates/debug-libreoffice
   ```
   This will show you exactly what commands are available and what's failing.

2. **Check the health endpoint**:
   ```
   GET /api/templates/health
   ```
   This will tell you if LibreOffice is detected.

3. **Common solutions**:

   **For local development:**
   - Install LibreOffice: `sudo apt-get install libreoffice` (Ubuntu/Debian)
   - Or: `brew install --cask libreoffice` (macOS)

   **For deployment:**
   - The Nixpacks configuration should handle this automatically
   - If still failing, check deployment logs for PATH issues
   - Try adding more paths to the PATH variable in nixpacks.toml

4. **Fallback behavior**:
   - If PDF conversion fails, the system will still generate DOCX
   - Check the response for `warning` field indicating PDF conversion issues
   - The frontend will offer to download DOCX instead of PDF

### Template Processing Errors

1. **"Template not found"**: Ensure template exists in `public/templates/`
2. **"Duplicate open tag"**: Use `{PLACEHOLDER}` not `{{PLACEHOLDER}}`
3. **Missing placeholders**: All placeholders in template must be provided in data

### File Permission Issues

Ensure the application has write permissions to:
- `public/templates/` (for uploads)
- `temp/outputs/` (for generated files)

## Error Handling

The system includes comprehensive error handling:

- **Template not found**: 404 error with clear message
- **LibreOffice unavailable**: Warning in response, DOCX still generated
- **Invalid data**: 400 error with validation details
- **Processing errors**: 500 error with detailed error message

## Logging

All operations are logged to console with detailed information:
- Template processing steps
- LibreOffice command attempts
- File operations
- Error details

## Security

- File downloads prevent directory traversal
- Template uploads validate file extensions
- Temporary files are cleaned up automatically
- No sensitive data is logged
