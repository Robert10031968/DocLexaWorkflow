import express from 'express';
import multer from 'multer';
import cors from 'cors';
import helmet from 'helmet';
import { config, validateConfig } from '../config';
import { WorkflowOrchestrator } from '../services/workflowOrchestrator';
import { logger, logWorkflowStep, logError } from '../utils/logger';
import { FileUpload, SuccessResponse, ErrorResponse } from '../types';
import Joi from 'joi';

// Initialize configuration
validateConfig();

const app = express();
const port = config.server.port;

// Middleware
app.use(helmet());
app.use(cors());
app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ extended: true, limit: '10mb' }));

// Configure multer for file uploads
const storage = multer.memoryStorage();
const upload = multer({
  storage,
  limits: {
    fileSize: config.upload.maxFileSize,
  },
  fileFilter: (req, file, cb) => {
    const allowedMimeTypes = [
      'application/pdf',
      'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
      'text/plain',
      'image/jpeg',
      'image/jpg',
      'image/png',
    ];

    if (allowedMimeTypes.includes(file.mimetype)) {
      cb(null, true);
    } else {
      cb(new Error(`Unsupported file type: ${file.mimetype}`));
    }
  },
});

// Initialize workflow orchestrator
const workflowOrchestrator = WorkflowOrchestrator.getInstance();

// Validation schemas
const fileUploadSchema = Joi.object({
  originalname: Joi.string().required(),
  mimetype: Joi.string().required(),
  size: Joi.number().max(config.upload.maxFileSize).required(),
});

// Health check endpoint
app.get('/health', (req, res) => {
  res.json({
    status: 'healthy',
    timestamp: new Date().toISOString(),
    version: '1.0.0',
  });
});

// Document analysis endpoint
app.post('/api/analyze', upload.single('document'), async (req, res) => {
  const startTime = Date.now();
  logWorkflowStep('api_request_start', { 
    endpoint: '/api/analyze',
    ip: req.ip,
    userAgent: req.get('User-Agent')
  });

  try {
    // Validate file upload
    if (!req.file) {
      const errorResponse: ErrorResponse = {
        error: 'FILE_MISSING',
        message: 'No file uploaded',
        timestamp: new Date().toISOString(),
      };
      return res.status(400).json(errorResponse);
    }

    // Validate file data
    const fileData: FileUpload = {
      originalname: req.file.originalname,
      mimetype: req.file.mimetype,
      buffer: req.file.buffer,
      size: req.file.size,
    };

    const { error: validationError } = fileUploadSchema.validate(fileData);
    if (validationError) {
      const errorResponse: ErrorResponse = {
        error: 'VALIDATION_ERROR',
        message: validationError.details[0].message,
        timestamp: new Date().toISOString(),
      };
      return res.status(400).json(errorResponse);
    }

    // Validate file with workflow orchestrator
    const validation = workflowOrchestrator.validateFile(fileData);
    if (!validation.isValid) {
      const errorResponse: ErrorResponse = {
        error: 'FILE_VALIDATION_ERROR',
        message: validation.error || 'File validation failed',
        timestamp: new Date().toISOString(),
      };
      return res.status(400).json(errorResponse);
    }

    // Execute workflow
    const result = await workflowOrchestrator.executeWorkflow(fileData);

    // Prepare success response
    const successResponse: SuccessResponse = {
      success: true,
      data: result,
      timestamp: new Date().toISOString(),
    };

    logPerformance('api_request_total', Date.now() - startTime);
    logWorkflowStep('api_request_complete', { 
      endpoint: '/api/analyze',
      processingTime: Date.now() - startTime,
      documentType: result.document_type
    });

    res.status(200).json(successResponse);
  } catch (error) {
    logError(error as Error, 'api_analyze');
    
    const errorResponse: ErrorResponse = {
      error: 'PROCESSING_ERROR',
      message: error instanceof Error ? error.message : 'Unknown error occurred',
      timestamp: new Date().toISOString(),
    };

    res.status(500).json(errorResponse);
  }
});

// Get workflow statistics endpoint
app.get('/api/stats', (req, res) => {
  try {
    const stats = workflowOrchestrator.getWorkflowStats();
    res.json({
      success: true,
      data: stats,
      timestamp: new Date().toISOString(),
    });
  } catch (error) {
    logError(error as Error, 'api_stats');
    res.status(500).json({
      error: 'STATS_ERROR',
      message: 'Failed to retrieve statistics',
      timestamp: new Date().toISOString(),
    });
  }
});

// Error handling middleware
app.use((error: any, req: express.Request, res: express.Response, next: express.NextFunction) => {
  logError(error, 'express_middleware');
  
  if (error instanceof multer.MulterError) {
    if (error.code === 'LIMIT_FILE_SIZE') {
      return res.status(400).json({
        error: 'FILE_TOO_LARGE',
        message: 'File size exceeds the maximum limit',
        timestamp: new Date().toISOString(),
      });
    }
  }

  res.status(500).json({
    error: 'INTERNAL_SERVER_ERROR',
    message: 'An unexpected error occurred',
    timestamp: new Date().toISOString(),
  });
});

// 404 handler
app.use('*', (req, res) => {
  res.status(404).json({
    error: 'NOT_FOUND',
    message: 'Endpoint not found',
    timestamp: new Date().toISOString(),
  });
});

// Graceful shutdown
process.on('SIGTERM', async () => {
  logger.info('SIGTERM received, shutting down gracefully');
  await workflowOrchestrator.cleanup();
  process.exit(0);
});

process.on('SIGINT', async () => {
  logger.info('SIGINT received, shutting down gracefully');
  await workflowOrchestrator.cleanup();
  process.exit(0);
});

// Start server
app.listen(port, () => {
  logger.info(`DocLexa Workflow Server running on port ${port}`);
  logger.info(`Environment: ${config.server.nodeEnv}`);
  logger.info(`Health check available at: http://localhost:${port}/health`);
});

export default app; 