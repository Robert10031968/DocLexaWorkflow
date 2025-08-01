import pdfParse from 'pdf-parse';
import mammoth from 'mammoth';
import Tesseract from 'tesseract.js';
import sharp from 'sharp';
import { createWorker } from 'tesseract.js';
import { FileUpload } from '../types';
import { logger, logWorkflowStep, logError } from '../utils/logger';
import { config } from '../config';

export class TextExtractor {
  private static instance: TextExtractor;
  private tesseractWorker: Tesseract.Worker | null = null;

  private constructor() {}

  public static getInstance(): TextExtractor {
    if (!TextExtractor.instance) {
      TextExtractor.instance = new TextExtractor();
    }
    return TextExtractor.instance;
  }

  /**
   * Extract text from uploaded file based on its type
   */
  public async extractText(file: FileUpload): Promise<string> {
    const startTime = Date.now();
    logWorkflowStep('extractText', { filename: file.originalname, size: file.size });

    try {
      let extractedText = '';

      switch (file.mimetype) {
        case 'application/pdf':
          extractedText = await this.extractFromPDF(file.buffer);
          break;
        case 'application/vnd.openxmlformats-officedocument.wordprocessingml.document':
          extractedText = await this.extractFromDOCX(file.buffer);
          break;
        case 'text/plain':
          extractedText = await this.extractFromTXT(file.buffer);
          break;
        case 'image/jpeg':
        case 'image/jpg':
        case 'image/png':
          extractedText = await this.extractFromImage(file.buffer);
          break;
        default:
          throw new Error(`Unsupported file type: ${file.mimetype}`);
      }

      // Normalize the extracted text
      const normalizedText = this.normalizeText(extractedText);
      
      logPerformance('extractText', Date.now() - startTime);
      logWorkflowStep('extractText_complete', { 
        originalLength: extractedText.length, 
        normalizedLength: normalizedText.length 
      });

      return normalizedText;
    } catch (error) {
      logError(error as Error, 'extractText');
      throw error;
    }
  }

  /**
   * Extract text from PDF files
   */
  private async extractFromPDF(buffer: Buffer): Promise<string> {
    try {
      const data = await pdfParse(buffer);
      return data.text;
    } catch (error) {
      logError(error as Error, 'extractFromPDF');
      throw new Error('Failed to extract text from PDF');
    }
  }

  /**
   * Extract text from DOCX files with preserved paragraph structure
   */
  private async extractFromDOCX(buffer: Buffer): Promise<string> {
    try {
      const result = await mammoth.extractRawText({ buffer });
      return result.value;
    } catch (error) {
      logError(error as Error, 'extractFromDOCX');
      throw new Error('Failed to extract text from DOCX');
    }
  }

  /**
   * Extract text from TXT files
   */
  private async extractFromTXT(buffer: Buffer): Promise<string> {
    try {
      return buffer.toString('utf-8');
    } catch (error) {
      logError(error as Error, 'extractFromTXT');
      throw new Error('Failed to extract text from TXT');
    }
  }

  /**
   * Extract text from images using OCR
   */
  private async extractFromImage(buffer: Buffer): Promise<string> {
    try {
      // Preprocess image for better OCR results
      const processedImage = await sharp(buffer)
        .grayscale()
        .sharpen()
        .png()
        .toBuffer();

      // Initialize Tesseract worker if not already done
      if (!this.tesseractWorker) {
        this.tesseractWorker = await createWorker(config.ocr.language);
      }

      const { data: { text } } = await this.tesseractWorker.recognize(processedImage);
      return text;
    } catch (error) {
      logError(error as Error, 'extractFromImage');
      throw new Error('Failed to extract text from image using OCR');
    }
  }

  /**
   * Normalize extracted text by removing unnecessary line breaks and extra whitespace
   */
  private normalizeText(text: string): string {
    return text
      // Remove excessive whitespace
      .replace(/\s+/g, ' ')
      // Remove excessive line breaks
      .replace(/\n\s*\n/g, '\n')
      // Remove leading/trailing whitespace
      .trim()
      // Normalize paragraph breaks
      .replace(/\n\s*\n/g, '\n\n')
      // Remove excessive spaces around punctuation
      .replace(/\s+([.,!?;:])/g, '$1')
      // Ensure proper spacing after punctuation
      .replace(/([.,!?;:])\s*([A-Z])/g, '$1 $2');
  }

  /**
   * Clean up resources
   */
  public async cleanup(): Promise<void> {
    if (this.tesseractWorker) {
      await this.tesseractWorker.terminate();
      this.tesseractWorker = null;
    }
  }

  /**
   * Detect if a PDF is scanned (image-based)
   */
  private async isScannedPDF(buffer: Buffer): Promise<boolean> {
    try {
      const data = await pdfParse(buffer);
      // If text extraction returns very little text, it's likely scanned
      return data.text.trim().length < 100;
    } catch (error) {
      // If PDF parsing fails, treat as scanned
      return true;
    }
  }

  /**
   * Get file type information
   */
  public getFileTypeInfo(mimetype: string): { isImage: boolean; isScanned: boolean } {
    const imageTypes = ['image/jpeg', 'image/jpg', 'image/png'];
    return {
      isImage: imageTypes.includes(mimetype),
      isScanned: false, // Will be determined during processing
    };
  }
} 