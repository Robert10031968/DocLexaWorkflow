import './server';
import { logger } from './utils/logger';
import { validateConfig } from './config';

// Initialize the application
async function initializeApp(): Promise<void> {
  try {
    // Validate configuration
    validateConfig();
    
    logger.info('DocLexa Workflow Application starting...');
    logger.info('Configuration validated successfully');
    
    // Additional initialization can be added here
    // For example: database connections, cache initialization, etc.
    
    logger.info('DocLexa Workflow Application started successfully');
  } catch (error) {
    logger.error('Failed to initialize application:', error);
    process.exit(1);
  }
}

// Handle uncaught exceptions
process.on('uncaughtException', (error) => {
  logger.error('Uncaught Exception:', error);
  process.exit(1);
});

// Handle unhandled promise rejections
process.on('unhandledRejection', (reason, promise) => {
  logger.error('Unhandled Rejection at:', promise, 'reason:', reason);
  process.exit(1);
});

// Initialize the application
initializeApp(); 