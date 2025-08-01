export type DocumentType = 
  | "Official government letter"
  | "Legal/contract document"
  | "Marketing or spam letter"
  | "Invoice or bill"
  | "General correspondence";

export interface ChunkAnalysis {
  document_type: DocumentType;
  key_facts: string[];
  suspicious_elements: string[];
  summary: string;
  recommendations: string[];
}

export interface FinalReport {
  document_type: DocumentType;
  key_facts: string[];
  suspicious_elements: string[];
  summary: string;
  recommendations: string[];
  pdf_url?: string;
}

export interface WorkflowResult {
  document_type: DocumentType;
  report: FinalReport;
  pdf_url: string;
}

export interface FileUpload {
  originalname: string;
  mimetype: string;
  buffer: Buffer;
  size: number;
}

export interface ProcessingOptions {
  chunkSize: number;
  maxTokens: number;
  preserveParagraphs: boolean;
}

export interface ErrorResponse {
  error: string;
  message: string;
  timestamp: string;
}

export interface SuccessResponse {
  success: boolean;
  data: WorkflowResult;
  timestamp: string;
} 