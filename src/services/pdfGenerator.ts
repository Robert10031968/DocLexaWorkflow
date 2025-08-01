import PDFDocument from 'pdfkit';
import { FinalReport } from '../types';
import { logger, logWorkflowStep, logError } from '../utils/logger';
import { v4 as uuidv4 } from 'uuid';
import path from 'path';
import fs from 'fs';

export class PDFGenerator {
  private static instance: PDFGenerator;

  private constructor() {}

  public static getInstance(): PDFGenerator {
    if (!PDFGenerator.instance) {
      PDFGenerator.instance = new PDFGenerator();
    }
    return PDFGenerator.instance;
  }

  /**
   * Generate PDF report from analysis results
   */
  public async generatePDFReport(report: FinalReport, filename?: string): Promise<Buffer> {
    const startTime = Date.now();
    logWorkflowStep('generatePDFReport', { documentType: report.document_type });

    try {
      const doc = new PDFDocument({
        size: 'A4',
        margins: {
          top: 50,
          bottom: 50,
          left: 50,
          right: 50,
        },
      });

      const chunks: Buffer[] = [];
      doc.on('data', (chunk) => chunks.push(chunk));

      // Generate PDF content
      this.generatePDFContent(doc, report);

      // Finalize the PDF
      doc.end();

      // Wait for all chunks to be collected
      return new Promise<Buffer>((resolve, reject) => {
        doc.on('end', () => {
          const pdfBuffer = Buffer.concat(chunks);
          logPerformance('generatePDFReport', Date.now() - startTime);
          logWorkflowStep('generatePDFReport_complete', { 
            bufferSize: pdfBuffer.length,
            filename: filename || 'report.pdf'
          });
          resolve(pdfBuffer);
        });

        doc.on('error', (error) => {
          logError(error, 'generatePDFReport');
          reject(error);
        });
      });
    } catch (error) {
      logError(error as Error, 'generatePDFReport');
      throw error;
    }
  }

  /**
   * Generate the PDF content
   */
  private generatePDFContent(doc: PDFKit.PDFDocument, report: FinalReport): void {
    // Header
    this.addHeader(doc, report.document_type);

    // Summary section
    this.addSummarySection(doc, report.summary);

    // Key facts section
    this.addKeyFactsSection(doc, report.key_facts);

    // Suspicious elements section
    if (report.suspicious_elements.length > 0) {
      this.addSuspiciousElementsSection(doc, report.suspicious_elements);
    }

    // Recommendations section
    this.addRecommendationsSection(doc, report.recommendations);

    // Footer
    this.addFooter(doc);
  }

  /**
   * Add header to the PDF
   */
  private addHeader(doc: PDFKit.PDFDocument, documentType: string): void {
    // Title
    doc.fontSize(24)
       .font('Helvetica-Bold')
       .fillColor('#2c3e50')
       .text('DocLexa Document Analysis Report', { align: 'center' });

    doc.moveDown(0.5);

    // Document type
    doc.fontSize(16)
       .font('Helvetica')
       .fillColor('#34495e')
       .text(`Document Type: ${documentType}`, { align: 'center' });

    doc.moveDown(1);

    // Date
    doc.fontSize(10)
       .font('Helvetica')
       .fillColor('#7f8c8d')
       .text(`Generated on: ${new Date().toLocaleDateString()} at ${new Date().toLocaleTimeString()}`, { align: 'center' });

    doc.moveDown(2);
  }

  /**
   * Add summary section
   */
  private addSummarySection(doc: PDFKit.PDFDocument, summary: string): void {
    this.addSectionTitle(doc, 'Executive Summary');
    
    doc.fontSize(12)
       .font('Helvetica')
       .fillColor('#2c3e50')
       .text(summary, { align: 'justify' });

    doc.moveDown(2);
  }

  /**
   * Add key facts section
   */
  private addKeyFactsSection(doc: PDFKit.PDFDocument, keyFacts: string[]): void {
    this.addSectionTitle(doc, 'Key Facts Identified');

    if (keyFacts.length === 0) {
      doc.fontSize(12)
         .font('Helvetica')
         .fillColor('#7f8c8d')
         .text('No key facts identified in this document.', { align: 'left' });
    } else {
      keyFacts.forEach((fact, index) => {
        doc.fontSize(12)
           .font('Helvetica')
           .fillColor('#2c3e50')
           .text(`• ${fact}`, { align: 'left' });
        
        if (index < keyFacts.length - 1) {
          doc.moveDown(0.3);
        }
      });
    }

    doc.moveDown(2);
  }

  /**
   * Add suspicious elements section
   */
  private addSuspiciousElementsSection(doc: PDFKit.PDFDocument, suspiciousElements: string[]): void {
    this.addSectionTitle(doc, 'Suspicious Elements Detected');

    suspiciousElements.forEach((element, index) => {
      doc.fontSize(12)
         .font('Helvetica')
         .fillColor('#e74c3c')
         .text(`⚠ ${element}`, { align: 'left' });
      
      if (index < suspiciousElements.length - 1) {
        doc.moveDown(0.3);
      }
    });

    doc.moveDown(2);
  }

  /**
   * Add recommendations section
   */
  private addRecommendationsSection(doc: PDFKit.PDFDocument, recommendations: string[]): void {
    this.addSectionTitle(doc, 'Recommendations');

    if (recommendations.length === 0) {
      doc.fontSize(12)
         .font('Helvetica')
         .fillColor('#7f8c8d')
         .text('No specific recommendations for this document.', { align: 'left' });
    } else {
      recommendations.forEach((recommendation, index) => {
        doc.fontSize(12)
           .font('Helvetica')
           .fillColor('#27ae60')
           .text(`• ${recommendation}`, { align: 'left' });
        
        if (index < recommendations.length - 1) {
          doc.moveDown(0.3);
        }
      });
    }

    doc.moveDown(2);
  }

  /**
   * Add section title
   */
  private addSectionTitle(doc: PDFKit.PDFDocument, title: string): void {
    doc.fontSize(16)
       .font('Helvetica-Bold')
       .fillColor('#2c3e50')
       .text(title, { align: 'left' });

    doc.moveDown(0.5);
  }

  /**
   * Add footer to the PDF
   */
  private addFooter(doc: PDFKit.PDFDocument): void {
    const pageCount = doc.bufferedPageRange().count;
    
    for (let i = 0; i < pageCount; i++) {
      doc.switchToPage(i);
      
      doc.fontSize(8)
         .font('Helvetica')
         .fillColor('#95a5a6')
         .text(
           `DocLexa Document Analysis Report - Page ${i + 1} of ${pageCount}`,
           50,
           doc.page.height - 50,
           { align: 'center', width: doc.page.width - 100 }
         );
    }
  }

  /**
   * Save PDF to file (for debugging/testing)
   */
  public async savePDFToFile(pdfBuffer: Buffer, filename: string): Promise<string> {
    try {
      const uploadPath = path.resolve('./uploads');
      if (!fs.existsSync(uploadPath)) {
        fs.mkdirSync(uploadPath, { recursive: true });
      }

      const filePath = path.join(uploadPath, filename);
      fs.writeFileSync(filePath, pdfBuffer);
      
      logWorkflowStep('savePDFToFile', { filePath, size: pdfBuffer.length });
      return filePath;
    } catch (error) {
      logError(error as Error, 'savePDFToFile');
      throw error;
    }
  }

  /**
   * Generate filename for PDF
   */
  public generateFilename(documentType: string): string {
    const timestamp = new Date().toISOString().replace(/[:.]/g, '-');
    const sanitizedType = documentType.replace(/[^a-zA-Z0-9]/g, '_');
    return `doclexa_report_${sanitizedType}_${timestamp}.pdf`;
  }
} 