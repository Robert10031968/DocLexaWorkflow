import winston from 'winston';
import path from 'path';
import { config } from '../config';

// Create logs directory if it doesn't exist
const fs = require('fs');
const logDir = path.dirname(config.logging.logFile);
if (!fs.existsSync(logDir)) {
  fs.mkdirSync(logDir, { recursive: true });
}

// Define log format
const logFormat = winston.format.combine(
  winston.format.timestamp(),
  winston.format.errors({ stack: true }),
  winston.format.json()
);

// Create logger instance
export const logger = winston.createLogger({
  level: config.logging.level,
  format: logFormat,
  defaultMeta: { service: 'doclexa-workflow' },
  transports: [
    // Console transport
    new winston.transports.Console({
      format: winston.format.combine(
        winston.format.colorize(),
        winston.format.simple()
      ),
    }),
    // File transport
    new winston.transports.File({
      filename: config.logging.logFile,
      maxsize: 5242880, // 5MB
      maxFiles: 5,
    }),
  ],
});

// Log levels: error, warn, info, http, verbose, debug, silly
export const logLevels = {
  error: 0,
  warn: 1,
  info: 2,
  http: 3,
  verbose: 4,
  debug: 5,
  silly: 6,
};

// Helper functions for structured logging
export const logWorkflowStep = (step: string, data?: any) => {
  logger.info(`Workflow step: ${step}`, { step, data });
};

export const logError = (error: Error, context?: string) => {
  logger.error(`Error in ${context || 'workflow'}: ${error.message}`, {
    error: error.stack,
    context,
  });
};

export const logPerformance = (operation: string, duration: number) => {
  logger.info(`Performance: ${operation} took ${duration}ms`, {
    operation,
    duration,
  });
}; 