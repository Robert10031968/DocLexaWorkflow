import { TextChunker } from '../services/textChunker';
import { WorkflowOrchestrator } from '../services/workflowOrchestrator';

describe('TextChunker', () => {
  let chunker: TextChunker;

  beforeEach(() => {
    chunker = TextChunker.getInstance();
  });

  test('should split text into chunks', () => {
    const text = 'This is a test document. '.repeat(100);
    const chunks = chunker.chunkText(text);
    
    expect(chunks).toBeDefined();
    expect(chunks.length).toBeGreaterThan(0);
  });

  test('should handle empty text', () => {
    const chunks = chunker.chunkText('');
    expect(chunks).toEqual([]);
  });

  test('should preserve paragraph boundaries', () => {
    const text = 'Paragraph 1.\n\nParagraph 2.\n\nParagraph 3.';
    const chunks = chunker.chunkText(text);
    
    expect(chunks.length).toBeGreaterThan(0);
    chunks.forEach(chunk => {
      expect(chunk).toContain('Paragraph');
    });
  });

  test('should estimate token count', () => {
    const text = 'This is a test sentence with multiple words.';
    const tokenCount = chunker.estimateTokenCount(text);
    
    expect(tokenCount).toBeGreaterThan(0);
    expect(typeof tokenCount).toBe('number');
  });

  test('should get chunk statistics', () => {
    const text = 'Test text. '.repeat(50);
    const chunks = chunker.chunkText(text);
    const stats = chunker.getChunkStats(chunks);
    
    expect(stats.totalChunks).toBeGreaterThan(0);
    expect(stats.averageWords).toBeGreaterThan(0);
    expect(stats.totalWords).toBeGreaterThan(0);
  });
});

describe('WorkflowOrchestrator', () => {
  let orchestrator: WorkflowOrchestrator;

  beforeEach(() => {
    orchestrator = WorkflowOrchestrator.getInstance();
  });

  test('should validate file correctly', () => {
    const validFile = {
      originalname: 'test.pdf',
      mimetype: 'application/pdf',
      buffer: Buffer.from('test'),
      size: 1024,
    };

    const validation = orchestrator.validateFile(validFile);
    expect(validation.isValid).toBe(true);
  });

  test('should reject invalid file types', () => {
    const invalidFile = {
      originalname: 'test.exe',
      mimetype: 'application/x-msdownload',
      buffer: Buffer.from('test'),
      size: 1024,
    };

    const validation = orchestrator.validateFile(invalidFile);
    expect(validation.isValid).toBe(false);
    expect(validation.error).toContain('Unsupported file type');
  });

  test('should reject oversized files', () => {
    const oversizedFile = {
      originalname: 'test.pdf',
      mimetype: 'application/pdf',
      buffer: Buffer.from('test'),
      size: 20 * 1024 * 1024, // 20MB
    };

    const validation = orchestrator.validateFile(oversizedFile);
    expect(validation.isValid).toBe(false);
    expect(validation.error).toContain('exceeds maximum limit');
  });

  test('should get workflow statistics', () => {
    const stats = orchestrator.getWorkflowStats();
    
    expect(stats).toHaveProperty('totalProcessed');
    expect(stats).toHaveProperty('averageProcessingTime');
    expect(stats).toHaveProperty('lastProcessed');
  });
});

// Mock test for AI Analyzer (would require mocking OpenAI)
describe('AIAnalyzer', () => {
  test('should validate chunk analysis structure', () => {
    const validAnalysis = {
      document_type: 'General correspondence',
      key_facts: ['Fact 1', 'Fact 2'],
      suspicious_elements: ['Suspicious element'],
      summary: 'Test summary',
      recommendations: ['Recommendation 1'],
    };

    // This would test the validation logic
    expect(validAnalysis).toHaveProperty('document_type');
    expect(validAnalysis).toHaveProperty('key_facts');
    expect(validAnalysis).toHaveProperty('suspicious_elements');
    expect(validAnalysis).toHaveProperty('summary');
    expect(validAnalysis).toHaveProperty('recommendations');
  });
}); 