import { ProcessingOptions } from '../types';
import { logger, logWorkflowStep } from '../utils/logger';
import { config } from '../config';

export class TextChunker {
  private static instance: TextChunker;

  private constructor() {}

  public static getInstance(): TextChunker {
    if (!TextChunker.instance) {
      TextChunker.instance = new TextChunker();
    }
    return TextChunker.instance;
  }

  /**
   * Split text into logical chunks of approximately the specified size
   */
  public chunkText(text: string, options?: Partial<ProcessingOptions>): string[] {
    const startTime = Date.now();
    const opts = { ...config.processing, ...options };
    
    logWorkflowStep('chunkText', { 
      textLength: text.length, 
      targetChunkSize: opts.chunkSize 
    });

    if (!text || text.trim().length === 0) {
      return [];
    }

    // Split text into paragraphs first
    const paragraphs = this.splitIntoParagraphs(text);
    
    if (paragraphs.length === 0) {
      return [];
    }

    const chunks: string[] = [];
    let currentChunk = '';
    let currentWordCount = 0;

    for (const paragraph of paragraphs) {
      const paragraphWordCount = this.countWords(paragraph);
      
      // If adding this paragraph would exceed the chunk size
      if (currentWordCount + paragraphWordCount > opts.chunkSize && currentChunk.trim().length > 0) {
        // Save current chunk and start a new one
        chunks.push(currentChunk.trim());
        currentChunk = paragraph;
        currentWordCount = paragraphWordCount;
      } else {
        // Add paragraph to current chunk
        currentChunk += (currentChunk ? '\n\n' : '') + paragraph;
        currentWordCount += paragraphWordCount;
      }
    }

    // Add the last chunk if it has content
    if (currentChunk.trim().length > 0) {
      chunks.push(currentChunk.trim());
    }

    // Handle cases where individual paragraphs are too large
    const finalChunks: string[] = [];
    for (const chunk of chunks) {
      if (this.countWords(chunk) > opts.chunkSize * 1.5) {
        // Split large chunks into smaller pieces
        const subChunks = this.splitLargeChunk(chunk, opts.chunkSize);
        finalChunks.push(...subChunks);
      } else {
        finalChunks.push(chunk);
      }
    }

    logPerformance('chunkText', Date.now() - startTime);
    logWorkflowStep('chunkText_complete', { 
      chunkCount: finalChunks.length,
      averageChunkSize: finalChunks.length > 0 
        ? Math.round(finalChunks.reduce((sum, chunk) => sum + this.countWords(chunk), 0) / finalChunks.length)
        : 0
    });

    return finalChunks;
  }

  /**
   * Split text into paragraphs while preserving structure
   */
  private splitIntoParagraphs(text: string): string[] {
    return text
      .split(/\n\s*\n/)
      .map(paragraph => paragraph.trim())
      .filter(paragraph => paragraph.length > 0);
  }

  /**
   * Count words in a text string
   */
  private countWords(text: string): number {
    return text.trim().split(/\s+/).filter(word => word.length > 0).length;
  }

  /**
   * Split a large chunk into smaller pieces
   */
  private splitLargeChunk(chunk: string, targetSize: number): string[] {
    const sentences = this.splitIntoSentences(chunk);
    const subChunks: string[] = [];
    let currentSubChunk = '';
    let currentWordCount = 0;

    for (const sentence of sentences) {
      const sentenceWordCount = this.countWords(sentence);
      
      if (currentWordCount + sentenceWordCount > targetSize && currentSubChunk.trim().length > 0) {
        subChunks.push(currentSubChunk.trim());
        currentSubChunk = sentence;
        currentWordCount = sentenceWordCount;
      } else {
        currentSubChunk += (currentSubChunk ? ' ' : '') + sentence;
        currentWordCount += sentenceWordCount;
      }
    }

    if (currentSubChunk.trim().length > 0) {
      subChunks.push(currentSubChunk.trim());
    }

    return subChunks;
  }

  /**
   * Split text into sentences
   */
  private splitIntoSentences(text: string): string[] {
    return text
      .split(/(?<=[.!?])\s+/)
      .map(sentence => sentence.trim())
      .filter(sentence => sentence.length > 0);
  }

  /**
   * Estimate token count for a text (rough approximation)
   */
  public estimateTokenCount(text: string): number {
    // Rough approximation: 1 token ≈ 4 characters for English text
    return Math.ceil(text.length / 4);
  }

  /**
   * Get chunk statistics
   */
  public getChunkStats(chunks: string[]): {
    totalChunks: number;
    averageWords: number;
    averageTokens: number;
    totalWords: number;
    totalTokens: number;
  } {
    if (chunks.length === 0) {
      return {
        totalChunks: 0,
        averageWords: 0,
        averageTokens: 0,
        totalWords: 0,
        totalTokens: 0,
      };
    }

    const totalWords = chunks.reduce((sum, chunk) => sum + this.countWords(chunk), 0);
    const totalTokens = chunks.reduce((sum, chunk) => sum + this.estimateTokenCount(chunk), 0);

    return {
      totalChunks: chunks.length,
      averageWords: Math.round(totalWords / chunks.length),
      averageTokens: Math.round(totalTokens / chunks.length),
      totalWords,
      totalTokens,
    };
  }
} 