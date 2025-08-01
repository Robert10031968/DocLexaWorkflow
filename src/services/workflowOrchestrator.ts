import { FileUpload, WorkflowResult, FinalReport, ChunkAnalysis } from '../types';
import { TextExtractor } from './textExtractor';
import { AIAnalyzer } from './aiAnalyzer';
import { TextChunker } from './textChunker';
import { PDFGenerator } from './pdfGenerator';
import { StorageService } from './storageService';
import { logger, logWorkflowStep, logError, logPerformance } from '../utils/logger';

export class WorkflowOrchestrator {
  private static instance: WorkflowOrchestrator;
  private textExtractor: TextExtractor;
  private aiAnalyzer: AIAnalyzer;
  private textChunker: TextChunker;
  private pdfGenerator: PDFGenerator;
  private storageService: StorageService;

  private constructor() {
    this.textExtractor = TextExtractor.getInstance();
    this.aiAnalyzer = AIAnalyzer.getInstance();
    this.textChunker = TextChunker.getInstance();
    this.pdfGenerator = PDFGenerator.getInstance();
    this.storageService = StorageService.getInstance();
  }

  public static getInstance(): WorkflowOrchestrator {
    if (!WorkflowOrchestrator.instance) {
      WorkflowOrchestrator.instance = new WorkflowOrchestrator();
    }
    return WorkflowOrchestrator.instance;
  }

  /**
   * Execute the complete document analysis workflow
   */
  public async executeWorkflow(file: FileUpload): Promise<WorkflowResult> {
    const workflowStartTime = Date.now();
    logWorkflowStep('workflow_start', { 
      filename: file.originalname, 
      size: file.size,
      mimetype: file.mimetype 
    });

    try {
      // Step 1: Extract text from document
      const extractedText = await this.extractText(file);
      logWorkflowStep('workflow_step1_complete', { textLength: extractedText.length });

      // Step 2: Detect document type
      const documentType = await this.detectDocumentType(extractedText);
      logWorkflowStep('workflow_step2_complete', { documentType });

      // Step 3: Split text into chunks
      const chunks = this.chunkText(extractedText);
      logWorkflowStep('workflow_step3_complete', { chunkCount: chunks.length });

      // Step 4: Analyze each chunk
      const chunkAnalyses = await this.analyzeChunks(chunks);
      logWorkflowStep('workflow_step4_complete', { analysisCount: chunkAnalyses.length });

      // Step 5: Merge analyses into final report
      const finalReport = this.mergeAnalyses(chunkAnalyses);
      logWorkflowStep('workflow_step5_complete', { 
        factsCount: finalReport.key_facts.length,
        suspiciousCount: finalReport.suspicious_elements.length,
        recommendationsCount: finalReport.recommendations.length
      });

      // Step 6: Generate PDF report
      const pdfBuffer = await this.generatePDFReport(finalReport, documentType);
      logWorkflowStep('workflow_step6_complete', { pdfSize: pdfBuffer.length });

      // Step 7: Upload PDF to storage
      const pdfUrl = await this.uploadPDF(pdfBuffer, documentType);
      logWorkflowStep('workflow_step7_complete', { pdfUrl });

      // Create final result
      const result: WorkflowResult = {
        document_type: documentType,
        report: {
          ...finalReport,
          pdf_url: pdfUrl,
        },
        pdf_url: pdfUrl,
      };

      logPerformance('workflow_total', Date.now() - workflowStartTime);
      logWorkflowStep('workflow_complete', { 
        documentType,
        pdfUrl,
        totalTime: Date.now() - workflowStartTime
      });

      return result;
    } catch (error) {
      logError(error as Error, 'workflow_execution');
      throw error;
    }
  }

  /**
   * Extract text from uploaded file
   */
  private async extractText(file: FileUpload): Promise<string> {
    return await this.textExtractor.extractText(file);
  }

  /**
   * Detect document type using AI
   */
  private async detectDocumentType(text: string): Promise<string> {
    return await this.aiAnalyzer.detectDocumentType(text);
  }

  /**
   * Split text into logical chunks
   */
  private chunkText(text: string): string[] {
    return this.textChunker.chunkText(text);
  }

  /**
   * Analyze all text chunks
   */
  private async analyzeChunks(chunks: string[]): Promise<ChunkAnalysis[]> {
    const analyses: ChunkAnalysis[] = [];
    
    // Process chunks in parallel with concurrency limit
    const concurrencyLimit = 3;
    const chunkPromises: Promise<ChunkAnalysis>[] = [];

    for (let i = 0; i < chunks.length; i++) {
      const chunk = chunks[i];
      const chunkIndex = i;

      // Add to processing queue
      chunkPromises.push(this.aiAnalyzer.analyzeChunk(chunk, chunkIndex));

      // Process in batches to avoid overwhelming the AI API
      if (chunkPromises.length >= concurrencyLimit || i === chunks.length - 1) {
        const batchResults = await Promise.all(chunkPromises);
        analyses.push(...batchResults);
        chunkPromises.length = 0; // Clear the array
      }
    }

    return analyses;
  }

  /**
   * Merge chunk analyses into final report
   */
  private mergeAnalyses(analyses: ChunkAnalysis[]): FinalReport {
    const mergedAnalysis = this.aiAnalyzer.mergeAnalyses(analyses);
    
    return {
      document_type: mergedAnalysis.document_type,
      key_facts: mergedAnalysis.key_facts,
      suspicious_elements: mergedAnalysis.suspicious_elements,
      summary: mergedAnalysis.summary,
      recommendations: mergedAnalysis.recommendations,
    };
  }

  /**
   * Generate PDF report
   */
  private async generatePDFReport(report: FinalReport, documentType: string): Promise<Buffer> {
    const filename = this.storageService.generateUniqueFilename(documentType);
    return await this.pdfGenerator.generatePDFReport(report, filename);
  }

  /**
   * Upload PDF to storage
   */
  private async uploadPDF(pdfBuffer: Buffer, documentType: string): Promise<string> {
    const filename = this.storageService.generateUniqueFilename(documentType);
    return await this.storageService.uploadPDF(pdfBuffer, filename);
  }

  /**
   * Get workflow statistics
   */
  public getWorkflowStats(): {
    totalProcessed: number;
    averageProcessingTime: number;
    lastProcessed: string | null;
  } {
    // This would typically come from a database
    // For now, return mock data
    return {
      totalProcessed: 0,
      averageProcessingTime: 0,
      lastProcessed: null,
    };
  }

  /**
   * Validate file before processing
   */
  public validateFile(file: FileUpload): { isValid: boolean; error?: string } {
    // Check file size
    if (!this.storageService.validateFileSize(file.size)) {
      return {
        isValid: false,
        error: 'File size exceeds maximum limit of 10MB',
      };
    }

    // Check file type
    const supportedTypes = [
      'application/pdf',
      'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
      'text/plain',
      'image/jpeg',
      'image/jpg',
      'image/png',
    ];

    if (!supportedTypes.includes(file.mimetype)) {
      return {
        isValid: false,
        error: `Unsupported file type: ${file.mimetype}`,
      };
    }

    return { isValid: true };
  }

  /**
   * Cleanup resources
   */
  public async cleanup(): Promise<void> {
    try {
      await this.textExtractor.cleanup();
      logWorkflowStep('cleanup_complete');
    } catch (error) {
      logError(error as Error, 'cleanup');
    }
  }
} 