import dotenv from 'dotenv';
import path from 'path';

// Load environment variables
dotenv.config();

export const config = {
  // OpenAI Configuration
  openai: {
    apiKey: process.env.OPENAI_API_KEY || '',
    model: process.env.OPENAI_MODEL || 'gpt-4',
  },

  // Supabase Configuration
  supabase: {
    url: process.env.SUPABASE_URL || '',
    anonKey: process.env.SUPABASE_ANON_KEY || '',
    serviceRoleKey: process.env.SUPABASE_SERVICE_ROLE_KEY || '',
  },

  // Server Configuration
  server: {
    port: parseInt(process.env.PORT || '3000', 10),
    nodeEnv: process.env.NODE_ENV || 'development',
  },

  // File Upload Configuration
  upload: {
    maxFileSize: parseInt(process.env.MAX_FILE_SIZE || '10485760', 10), // 10MB
    uploadPath: process.env.UPLOAD_PATH || './uploads',
  },

  // Logging Configuration
  logging: {
    level: process.env.LOG_LEVEL || 'info',
    logFile: process.env.LOG_FILE || './logs/app.log',
  },

  // OCR Configuration
  ocr: {
    language: process.env.TESSERACT_LANG || 'eng',
  },

  // Processing Configuration
  processing: {
    chunkSize: 1000, // words
    maxTokens: 1500,
    preserveParagraphs: true,
  },
};

// Validate required configuration
export function validateConfig(): void {
  const requiredFields = [
    'openai.apiKey',
    'supabase.url',
    'supabase.anonKey',
    'supabase.serviceRoleKey',
  ];

  for (const field of requiredFields) {
    const value = field.split('.').reduce((obj, key) => obj[key], config);
    if (!value) {
      throw new Error(`Missing required configuration: ${field}`);
    }
  }
}

// Get absolute path for uploads
export function getUploadPath(): string {
  return path.resolve(config.upload.uploadPath);
} 