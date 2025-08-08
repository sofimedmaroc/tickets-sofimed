const express = require('express');
const multer = require('multer');
const cors = require('cors');
const path = require('path');
const fs = require('fs-extra');
const { v4: uuidv4 } = require('uuid');
const { processDocxTemplate } = require('./services/docxProcessor');
const { convertToPdf } = require('./services/pdfConverter');

const app = express();
const PORT = process.env.PORT || 3001;

// Middleware
app.use(cors());
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

// Create necessary directories
const uploadsDir = path.join(__dirname, 'uploads');
const templatesDir = path.join(__dirname, 'templates');
const outputsDir = path.join(__dirname, 'outputs');

fs.ensureDirSync(uploadsDir);
fs.ensureDirSync(templatesDir);
fs.ensureDirSync(outputsDir);

// Configure multer for file uploads
const storage = multer.diskStorage({
  destination: (req, file, cb) => {
    cb(null, uploadsDir);
  },
  filename: (req, file, cb) => {
    const uniqueName = `${Date.now()}-${uuidv4()}${path.extname(file.originalname)}`;
    cb(null, uniqueName);
  }
});

const upload = multer({ storage });

// Routes

// Health check endpoint
app.get('/health', (req, res) => {
  res.json({ status: 'OK', message: 'Server is running' });
});

// Upload template endpoint
app.post('/upload-template', upload.single('template'), async (req, res) => {
  try {
    if (!req.file) {
      return res.status(400).json({ error: 'No template file uploaded' });
    }

    const templatePath = path.join(templatesDir, req.file.originalname);
    await fs.move(req.file.path, templatePath);

    res.json({
      message: 'Template uploaded successfully',
      filename: req.file.originalname,
      path: templatePath
    });
  } catch (error) {
    console.error('Error uploading template:', error);
    res.status(500).json({ error: 'Failed to upload template' });
  }
});

// Process template with data
app.post('/process-template', async (req, res) => {
  try {
    const { templateName, data } = req.body;

    if (!templateName || !data) {
      return res.status(400).json({ 
        error: 'Template name and data are required' 
      });
    }

    const templatePath = path.join(templatesDir, templateName);
    
    if (!await fs.pathExists(templatePath)) {
      return res.status(404).json({ 
        error: 'Template not found' 
      });
    }

    // Generate unique filename for output
    const timestamp = Date.now();
    const docxOutputPath = path.join(outputsDir, `output-${timestamp}.docx`);
    const pdfOutputPath = path.join(outputsDir, `output-${timestamp}.pdf`);

    // Process the DOCX template
    await processDocxTemplate(templatePath, data, docxOutputPath);

    // Convert to PDF
    await convertToPdf(docxOutputPath, pdfOutputPath);

    res.json({
      message: 'Template processed successfully',
      files: {
        docx: {
          filename: path.basename(docxOutputPath),
          path: docxOutputPath,
          url: `/download/${path.basename(docxOutputPath)}`
        },
        pdf: {
          filename: path.basename(pdfOutputPath),
          path: pdfOutputPath,
          url: `/download/${path.basename(pdfOutputPath)}`
        }
      }
    });

  } catch (error) {
    console.error('Error processing template:', error);
    res.status(500).json({ 
      error: 'Failed to process template',
      details: error.message 
    });
  }
});

// Download files endpoint
app.get('/download/:filename', (req, res) => {
  const filename = req.params.filename;
  const filePath = path.join(outputsDir, filename);

  if (!fs.existsSync(filePath)) {
    return res.status(404).json({ error: 'File not found' });
  }

  res.download(filePath, filename, (err) => {
    if (err) {
      console.error('Error downloading file:', err);
      res.status(500).json({ error: 'Failed to download file' });
    }
  });
});

// List available templates
app.get('/templates', async (req, res) => {
  try {
    const files = await fs.readdir(templatesDir);
    const templates = files.filter(file => 
      file.toLowerCase().endsWith('.docx')
    );
    
    res.json({ templates });
  } catch (error) {
    console.error('Error listing templates:', error);
    res.status(500).json({ error: 'Failed to list templates' });
  }
});

// List generated files
app.get('/files', async (req, res) => {
  try {
    const files = await fs.readdir(outputsDir);
    const fileList = files.map(file => ({
      filename: file,
      path: path.join(outputsDir, file),
      url: `/download/${file}`,
      size: fs.statSync(path.join(outputsDir, file)).size
    }));
    
    res.json({ files: fileList });
  } catch (error) {
    console.error('Error listing files:', error);
    res.status(500).json({ error: 'Failed to list files' });
  }
});

// Error handling middleware
app.use((error, req, res, next) => {
  console.error('Unhandled error:', error);
  res.status(500).json({ error: 'Internal server error' });
});

// 404 handler
app.use((req, res) => {
  res.status(404).json({ error: 'Endpoint not found' });
});

app.listen(PORT, () => {
  console.log(`Server running on port ${PORT}`);
  console.log(`Health check: http://localhost:${PORT}/health`);
  console.log(`Upload template: POST http://localhost:${PORT}/upload-template`);
  console.log(`Process template: POST http://localhost:${PORT}/process-template`);
});
