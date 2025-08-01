import { createClient, SupabaseClient } from '@supabase/supabase-js';
import { config } from '../config';
import { logger, logWorkflowStep, logError } from '../utils/logger';
import { v4 as uuidv4 } from 'uuid';

export class StorageService {
  private static instance: StorageService;
  private supabase: SupabaseClient;

  private constructor() {
    this.supabase = createClient(config.supabase.url, config.supabase.serviceRoleKey);
  }

  public static getInstance(): StorageService {
    if (!StorageService.instance) {
      StorageService.instance = new StorageService();
    }
    return StorageService.instance;
  }

  /**
   * Upload PDF buffer to Supabase storage
   */
  public async uploadPDF(pdfBuffer: Buffer, filename: string): Promise<string> {
    const startTime = Date.now();
    logWorkflowStep('uploadPDF', { filename, bufferSize: pdfBuffer.length });

    try {
      const bucketName = 'doclexa-reports';
      
      // Ensure bucket exists
      await this.ensureBucketExists(bucketName);

      // Upload file
      const { data, error } = await this.supabase.storage
        .from(bucketName)
        .upload(filename, pdfBuffer, {
          contentType: 'application/pdf',
          cacheControl: '3600',
          upsert: false,
        });

      if (error) {
        throw new Error(`Failed to upload PDF: ${error.message}`);
      }

      // Get public URL
      const { data: urlData } = this.supabase.storage
        .from(bucketName)
        .getPublicUrl(filename);

      const publicUrl = urlData.publicUrl;
      
      logPerformance('uploadPDF', Date.now() - startTime);
      logWorkflowStep('uploadPDF_complete', { 
        filename, 
        publicUrl,
        fileId: data?.id 
      });

      return publicUrl;
    } catch (error) {
      logError(error as Error, 'uploadPDF');
      throw error;
    }
  }

  /**
   * Ensure storage bucket exists
   */
  private async ensureBucketExists(bucketName: string): Promise<void> {
    try {
      const { data: buckets } = await this.supabase.storage.listBuckets();
      const bucketExists = buckets?.some(bucket => bucket.name === bucketName);

      if (!bucketExists) {
        const { error } = await this.supabase.storage.createBucket(bucketName, {
          public: true,
          allowedMimeTypes: ['application/pdf'],
          fileSizeLimit: 10485760, // 10MB
        });

        if (error) {
          throw new Error(`Failed to create bucket: ${error.message}`);
        }

        logWorkflowStep('bucket_created', { bucketName });
      }
    } catch (error) {
      logError(error as Error, 'ensureBucketExists');
      throw error;
    }
  }

  /**
   * Delete PDF from storage
   */
  public async deletePDF(filename: string): Promise<void> {
    try {
      const { error } = await this.supabase.storage
        .from('doclexa-reports')
        .remove([filename]);

      if (error) {
        throw new Error(`Failed to delete PDF: ${error.message}`);
      }

      logWorkflowStep('deletePDF', { filename });
    } catch (error) {
      logError(error as Error, 'deletePDF');
      throw error;
    }
  }

  /**
   * List all PDF reports
   */
  public async listPDFReports(): Promise<Array<{ name: string; url: string; size: number; created_at: string }>> {
    try {
      const { data, error } = await this.supabase.storage
        .from('doclexa-reports')
        .list('', {
          limit: 100,
          offset: 0,
          sortBy: { column: 'created_at', order: 'desc' },
        });

      if (error) {
        throw new Error(`Failed to list PDF reports: ${error.message}`);
      }

      const reports = await Promise.all(
        (data || []).map(async (file) => {
          const { data: urlData } = this.supabase.storage
            .from('doclexa-reports')
            .getPublicUrl(file.name);

          return {
            name: file.name,
            url: urlData.publicUrl,
            size: file.metadata?.size || 0,
            created_at: file.created_at,
          };
        })
      );

      return reports;
    } catch (error) {
      logError(error as Error, 'listPDFReports');
      throw error;
    }
  }

  /**
   * Get storage statistics
   */
  public async getStorageStats(): Promise<{
    totalFiles: number;
    totalSize: number;
    bucketName: string;
  }> {
    try {
      const { data, error } = await this.supabase.storage
        .from('doclexa-reports')
        .list('', {
          limit: 1000,
          offset: 0,
        });

      if (error) {
        throw new Error(`Failed to get storage stats: ${error.message}`);
      }

      const totalSize = (data || []).reduce((sum, file) => {
        return sum + (file.metadata?.size || 0);
      }, 0);

      return {
        totalFiles: data?.length || 0,
        totalSize,
        bucketName: 'doclexa-reports',
      };
    } catch (error) {
      logError(error as Error, 'getStorageStats');
      throw error;
    }
  }

  /**
   * Generate unique filename for PDF
   */
  public generateUniqueFilename(documentType: string): string {
    const timestamp = new Date().toISOString().replace(/[:.]/g, '-');
    const sanitizedType = documentType.replace(/[^a-zA-Z0-9]/g, '_');
    const uuid = uuidv4().substring(0, 8);
    return `doclexa_report_${sanitizedType}_${timestamp}_${uuid}.pdf`;
  }

  /**
   * Validate file size
   */
  public validateFileSize(size: number): boolean {
    const maxSize = 10 * 1024 * 1024; // 10MB
    return size <= maxSize;
  }

  /**
   * Get file metadata
   */
  public async getFileMetadata(filename: string): Promise<{
    size: number;
    created_at: string;
    last_accessed_at: string;
    metadata: any;
  } | null> {
    try {
      const { data, error } = await this.supabase.storage
        .from('doclexa-reports')
        .list('', {
          limit: 1,
          offset: 0,
          search: filename,
        });

      if (error) {
        throw new Error(`Failed to get file metadata: ${error.message}`);
      }

      const file = data?.[0];
      if (!file) {
        return null;
      }

      return {
        size: file.metadata?.size || 0,
        created_at: file.created_at,
        last_accessed_at: file.updated_at,
        metadata: file.metadata,
      };
    } catch (error) {
      logError(error as Error, 'getFileMetadata');
      throw error;
    }
  }
} 