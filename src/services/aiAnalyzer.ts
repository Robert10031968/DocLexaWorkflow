import OpenAI from 'openai';
import { DocumentType, ChunkAnalysis } from '../types';
import { logger, logWorkflowStep, logError } from '../utils/logger';
import { config } from '../config';

export class AIAnalyzer {
  private static instance: AIAnalyzer;
  private openai: OpenAI;

  private constructor() {
    this.openai = new OpenAI({
      apiKey: config.openai.apiKey,
    });
  }

  public static getInstance(): AIAnalyzer {
    if (!AIAnalyzer.instance) {
      AIAnalyzer.instance = new AIAnalyzer();
    }
    return AIAnalyzer.instance;
  }

  /**
   * Detect document type using AI
   */
  public async detectDocumentType(text: string): Promise<DocumentType> {
    const startTime = Date.now();
    logWorkflowStep('detectDocumentType', { textLength: text.length });

    try {
      const prompt = `Analyze the following document text and classify it into exactly one of these categories:
- "Official government letter"
- "Legal/contract document" 
- "Marketing or spam letter"
- "Invoice or bill"
- "General correspondence"

Document text:
${text.substring(0, 2000)}...

Respond with ONLY the category name, nothing else.`;

      const response = await this.openai.chat.completions.create({
        model: config.openai.model,
        messages: [
          {
            role: 'system',
            content: 'You are a document classification expert. Respond with only the exact category name from the provided list.'
          },
          {
            role: 'user',
            content: prompt
          }
        ],
        temperature: 0.1,
        max_tokens: 50,
      });

      const result = response.choices[0]?.message?.content?.trim();
      
      if (!result) {
        throw new Error('No response from AI for document classification');
      }

      // Validate the response is one of the expected types
      const validTypes: DocumentType[] = [
        "Official government letter",
        "Legal/contract document",
        "Marketing or spam letter",
        "Invoice or bill",
        "General correspondence"
      ];

      if (!validTypes.includes(result as DocumentType)) {
        logger.warn(`Invalid document type returned: ${result}, defaulting to General correspondence`);
        return "General correspondence";
      }

      logPerformance('detectDocumentType', Date.now() - startTime);
      logWorkflowStep('detectDocumentType_complete', { documentType: result });

      return result as DocumentType;
    } catch (error) {
      logError(error as Error, 'detectDocumentType');
      throw error;
    }
  }

  /**
   * Analyze a text chunk and return structured results
   */
  public async analyzeChunk(text: string, chunkIndex: number): Promise<ChunkAnalysis> {
    const startTime = Date.now();
    logWorkflowStep('analyzeChunk', { chunkIndex, textLength: text.length });

    try {
      const prompt = `Analyze the following document chunk and provide a structured analysis. Respond with ONLY a valid JSON object in this exact format:

{
  "document_type": "Official government letter" | "Legal/contract document" | "Marketing or spam letter" | "Invoice or bill" | "General correspondence",
  "key_facts": ["fact1", "fact2", "fact3"],
  "suspicious_elements": ["element1", "element2"],
  "summary": "A concise summary of the content in 2-3 sentences",
  "recommendations": ["recommendation1", "recommendation2"]
}

Document chunk:
${text}

Important: Respond with ONLY the JSON object, no additional text or explanations.`;

      const response = await this.openai.chat.completions.create({
        model: config.openai.model,
        messages: [
          {
            role: 'system',
            content: 'You are a document analysis expert. Always respond with valid JSON in the exact format specified.'
          },
          {
            role: 'user',
            content: prompt
          }
        ],
        temperature: 0.2,
        max_tokens: 1000,
      });

      const result = response.choices[0]?.message?.content?.trim();
      
      if (!result) {
        throw new Error('No response from AI for chunk analysis');
      }

      // Parse and validate the JSON response
      let analysis: ChunkAnalysis;
      try {
        analysis = JSON.parse(result);
      } catch (parseError) {
        logError(parseError as Error, 'analyzeChunk_parse');
        throw new Error('Invalid JSON response from AI');
      }

      // Validate the structure
      if (!this.validateChunkAnalysis(analysis)) {
        throw new Error('Invalid analysis structure from AI');
      }

      logPerformance('analyzeChunk', Date.now() - startTime);
      logWorkflowStep('analyzeChunk_complete', { 
        chunkIndex, 
        documentType: analysis.document_type,
        factsCount: analysis.key_facts.length,
        suspiciousCount: analysis.suspicious_elements.length
      });

      return analysis;
    } catch (error) {
      logError(error as Error, 'analyzeChunk');
      throw error;
    }
  }

  /**
   * Validate chunk analysis structure
   */
  private validateChunkAnalysis(analysis: any): analysis is ChunkAnalysis {
    const validTypes: DocumentType[] = [
      "Official government letter",
      "Legal/contract document", 
      "Marketing or spam letter",
      "Invoice or bill",
      "General correspondence"
    ];

    return (
      analysis &&
      typeof analysis === 'object' &&
      validTypes.includes(analysis.document_type) &&
      Array.isArray(analysis.key_facts) &&
      Array.isArray(analysis.suspicious_elements) &&
      typeof analysis.summary === 'string' &&
      Array.isArray(analysis.recommendations) &&
      analysis.key_facts.every((fact: any) => typeof fact === 'string') &&
      analysis.suspicious_elements.every((element: any) => typeof element === 'string') &&
      analysis.recommendations.every((rec: any) => typeof rec === 'string')
    );
  }

  /**
   * Merge multiple chunk analyses into a unified report
   */
  public mergeAnalyses(analyses: ChunkAnalysis[]): ChunkAnalysis {
    logWorkflowStep('mergeAnalyses', { analysisCount: analyses.length });

    if (analyses.length === 0) {
      throw new Error('No analyses to merge');
    }

    // Use the most common document type
    const documentTypeCounts = new Map<DocumentType, number>();
    analyses.forEach(analysis => {
      const count = documentTypeCounts.get(analysis.document_type) || 0;
      documentTypeCounts.set(analysis.document_type, count + 1);
    });

    const documentType = Array.from(documentTypeCounts.entries())
      .sort((a, b) => b[1] - a[1])[0][0];

    // Deduplicate key facts and suspicious elements
    const allKeyFacts = new Set<string>();
    const allSuspiciousElements = new Set<string>();
    const allRecommendations = new Set<string>();

    analyses.forEach(analysis => {
      analysis.key_facts.forEach(fact => allKeyFacts.add(fact));
      analysis.suspicious_elements.forEach(element => allSuspiciousElements.add(element));
      analysis.recommendations.forEach(rec => allRecommendations.add(rec));
    });

    // Merge summaries
    const summaries = analyses.map(a => a.summary).filter(s => s.trim().length > 0);
    const mergedSummary = summaries.length > 0 
      ? summaries.join(' ') 
      : 'No content summary available';

    const mergedAnalysis: ChunkAnalysis = {
      document_type: documentType,
      key_facts: Array.from(allKeyFacts),
      suspicious_elements: Array.from(allSuspiciousElements),
      summary: mergedSummary,
      recommendations: Array.from(allRecommendations),
    };

    logWorkflowStep('mergeAnalyses_complete', {
      finalFactsCount: mergedAnalysis.key_facts.length,
      finalSuspiciousCount: mergedAnalysis.suspicious_elements.length,
      finalRecommendationsCount: mergedAnalysis.recommendations.length
    });

    return mergedAnalysis;
  }
} 