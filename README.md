# DocLexa Document Analysis Workflow

A production-ready Node.js/TypeScript workflow for analyzing uploaded documents and generating standardized reports using AI.

## Features

- **Multi-format Support**: PDF, DOCX, TXT, JPG, PNG
- **OCR Processing**: Automatic text extraction from images and scanned documents
- **AI-Powered Analysis**: Document classification and intelligent content analysis
- **Modular Architecture**: Clean, maintainable code with separation of concerns
- **Production Ready**: Comprehensive error handling, logging, and validation
- **PDF Generation**: Professional PDF reports with structured content
- **Cloud Storage**: Supabase integration for PDF storage and retrieval

## Architecture

```
src/
├── config/          # Configuration management
├── services/        # Core business logic
│   ├── textExtractor.ts    # Text extraction from various formats
│   ├── aiAnalyzer.ts       # AI-powered document analysis
│   ├── textChunker.ts      # Text chunking for analysis
│   ├── pdfGenerator.ts     # PDF report generation
│   ├── storageService.ts   # Supabase storage integration
│   └── workflowOrchestrator.ts  # Main workflow coordinator
├── server/          # Express server and API endpoints
├── types/           # TypeScript type definitions
├── utils/           # Utility functions and logging
└── index.ts         # Application entry point
```

## Workflow Process

1. **File Upload**: Accept documents in supported formats
2. **Text Extraction**: Extract and normalize text content
3. **Document Classification**: AI-powered document type detection
4. **Text Chunking**: Split content into manageable chunks
5. **Chunk Analysis**: Analyze each chunk for key facts, suspicious elements, and recommendations
6. **Report Generation**: Merge analyses into unified report
7. **PDF Creation**: Generate professional PDF report
8. **Storage Upload**: Store PDF in Supabase with public URL

## Document Types Supported

- Official government letter
- Legal/contract document
- Marketing or spam letter
- Invoice or bill
- General correspondence

## API Endpoints

### POST /api/analyze
Upload and analyze a document.

**Request:**
- Content-Type: `multipart/form-data`
- Body: `document` (file upload)

**Response:**
```json
{
  "success": true,
  "data": {
    "document_type": "Legal/contract document",
    "report": {
      "document_type": "Legal/contract document",
      "key_facts": ["fact1", "fact2"],
      "suspicious_elements": ["element1"],
      "summary": "Document summary",
      "recommendations": ["recommendation1"],
      "pdf_url": "https://supabase-url.com/report.pdf"
    },
    "pdf_url": "https://supabase-url.com/report.pdf"
  },
  "timestamp": "2024-01-01T00:00:00.000Z"
}
```

### GET /health
Health check endpoint.

### GET /api/stats
Get workflow statistics.

## Installation

1. **Clone the repository**
   ```bash
   git clone <repository-url>
   cd DocLexaWorkFlow
   ```

2. **Install dependencies**
   ```bash
   npm install
   ```

3. **Configure environment variables**
   ```bash
   cp env.example .env
   ```
   
   Edit `.env` with your configuration:
   ```env
   # OpenAI Configuration
   OPENAI_API_KEY=your_openai_api_key_here
   OPENAI_MODEL=gpt-4

   # Supabase Configuration
   SUPABASE_URL=your_supabase_url_here
   SUPABASE_ANON_KEY=your_supabase_anon_key_here
   SUPABASE_SERVICE_ROLE_KEY=your_supabase_service_role_key_here

   # Server Configuration
   PORT=3000
   NODE_ENV=development
   ```

4. **Build the project**
   ```bash
   npm run build
   ```

5. **Start the server**
   ```bash
   npm start
   ```

## Development

```bash
# Run in development mode
npm run dev

# Run tests
npm test

# Lint code
npm run lint

# Format code
npm run format
```

## Configuration

### Environment Variables

| Variable | Description | Default |
|----------|-------------|---------|
| `OPENAI_API_KEY` | OpenAI API key | Required |
| `OPENAI_MODEL` | OpenAI model to use | `gpt-4` |
| `SUPABASE_URL` | Supabase project URL | Required |
| `SUPABASE_ANON_KEY` | Supabase anonymous key | Required |
| `SUPABASE_SERVICE_ROLE_KEY` | Supabase service role key | Required |
| `PORT` | Server port | `3000` |
| `NODE_ENV` | Environment | `development` |
| `MAX_FILE_SIZE` | Maximum file size (bytes) | `10485760` (10MB) |
| `LOG_LEVEL` | Logging level | `info` |

### Processing Configuration

- **Chunk Size**: ~1000 words per chunk
- **Max Tokens**: 1500 tokens per analysis
- **Concurrency**: 3 parallel chunk analyses
- **File Size Limit**: 10MB per upload

## Error Handling

The workflow includes comprehensive error handling:

- **File Validation**: Size, type, and format validation
- **AI Response Validation**: JSON structure and content validation
- **Storage Error Handling**: Upload failures and retry logic
- **Graceful Degradation**: Fallback options for failed components

## Logging

Structured logging with Winston:

- **Console Output**: Colored, formatted logs
- **File Output**: JSON logs for production
- **Performance Tracking**: Operation timing
- **Error Tracking**: Detailed error context

## Security

- **Input Validation**: Comprehensive file and data validation
- **Helmet**: Security headers
- **CORS**: Configurable cross-origin requests
- **File Type Restrictions**: Whitelist of allowed formats
- **Size Limits**: File size restrictions

## Performance

- **Concurrent Processing**: Parallel chunk analysis
- **Memory Management**: Efficient buffer handling
- **Resource Cleanup**: Proper cleanup of OCR workers
- **Caching**: Tesseract worker reuse

## Testing

```bash
# Run all tests
npm test

# Run tests with coverage
npm run test:coverage

# Run specific test file
npm test -- --testNamePattern="TextExtractor"
```

## Deployment

### Docker

```dockerfile
FROM node:18-alpine
WORKDIR /app
COPY package*.json ./
RUN npm ci --only=production
COPY dist ./dist
EXPOSE 3000
CMD ["node", "dist/index.js"]
```

### Environment Setup

1. Set up Supabase project
2. Create storage bucket: `doclexa-reports`
3. Configure OpenAI API key
4. Set environment variables
5. Build and deploy

## Monitoring

- **Health Checks**: `/health` endpoint
- **Performance Metrics**: Operation timing logs
- **Error Tracking**: Structured error logging
- **Storage Monitoring**: File upload/download tracking

## Contributing

1. Fork the repository
2. Create a feature branch
3. Make your changes
4. Add tests
5. Submit a pull request

## License

MIT License - see LICENSE file for details.

## Support

For issues and questions:
- Create an issue in the repository
- Check the logs for detailed error information
- Verify configuration and environment variables 