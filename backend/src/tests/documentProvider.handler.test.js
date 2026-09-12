const {
  isProviderAvailable,
  validateDocumentChatProvider,
} = require('../controllers/document.controller');

describe('Document Controller - Provider Validation', () => {
  const originalEnv = { ...process.env };

  beforeEach(() => {
    jest.resetModules();
    process.env = { ...originalEnv };
  });

  afterAll(() => {
    process.env = { ...originalEnv };
  });

  describe('isProviderAvailable', () => {
    it('should return true for groq when GROQ_API_KEY is set', () => {
      process.env.GROQ_API_KEY = 'test-key';
      const result = isProviderAvailable('groq');
      expect(result.available).toBe(true);
    });

    it('should return false for groq when GROQ_API_KEY is missing', () => {
      delete process.env.GROQ_API_KEY;
      const result = isProviderAvailable('groq');
      expect(result.available).toBe(false);
      expect(result.reason).toBe('provider_not_configured');
      expect(result.details).toBe('GROQ_API_KEY');
    });

    it('should return true for openai when OPENAI_API_KEY is set', () => {
      delete process.env.GROQ_API_KEY;
      delete process.env.GEMINI_API_KEY;
      delete process.env.HF_API_KEY;
      delete process.env.OLLAMA_HOST;
      process.env.OPENAI_API_KEY = 'test-key';
      const result = isProviderAvailable('openai');
      expect(result.available).toBe(true);
    });

    it('should return true for gemini when GEMINI_API_KEY is set', () => {
      process.env.GEMINI_API_KEY = 'test-key';
      const result = isProviderAvailable('gemini');
      expect(result.available).toBe(true);
    });

    it('should return true for huggingface when HF_API_KEY is set', () => {
      process.env.HF_API_KEY = 'test-key';
      const result = isProviderAvailable('huggingface');
      expect(result.available).toBe(true);
    });

    it('should return true for ollama when OLLAMA_HOST is set', () => {
      process.env.OLLAMA_HOST = 'http://localhost:11434';
      const result = isProviderAvailable('ollama');
      expect(result.available).toBe(true);
    });

    it('should return unknown_provider for unrecognized provider', () => {
      const result = isProviderAvailable('unknown');
      expect(result.available).toBe(false);
      expect(result.reason).toBe('unknown_provider');
    });

    it('should treat empty environment variable as unavailable', () => {
      process.env.GROQ_API_KEY = '';
      const result = isProviderAvailable('groq');
      expect(result.available).toBe(false);
    });

    it('should treat whitespace-only environment variable as unavailable', () => {
      process.env.GROQ_API_KEY = '   ';
      const result = isProviderAvailable('groq');
      expect(result.available).toBe(false);
    });
  });

  describe('validateDocumentChatProvider', () => {
    it('should return valid when provider is configured', () => {
      delete process.env.OLLAMA_HOST;
      delete process.env.OPENAI_API_KEY;
      delete process.env.GEMINI_API_KEY;
      delete process.env.HF_API_KEY;
      process.env.GROQ_API_KEY = 'test-key';
      const result = validateDocumentChatProvider('groq');
      expect(result.valid).toBe(true);
      expect(result.provider).toBe('groq');
    });

    it('should fall back to another available provider', () => {
      delete process.env.OLLAMA_HOST;
      delete process.env.GROQ_API_KEY;
      delete process.env.GEMINI_API_KEY;
      delete process.env.HF_API_KEY;
      process.env.OPENAI_API_KEY = 'test-key';
      const result = validateDocumentChatProvider('ollama');
      expect(result.valid).toBe(true);
      expect(result.provider).toBe('openai');
    });

    it('should return error when no provider is configured at all', () => {
      delete process.env.OLLAMA_HOST;
      delete process.env.GROQ_API_KEY;
      delete process.env.OPENAI_API_KEY;
      delete process.env.GEMINI_API_KEY;
      delete process.env.HF_API_KEY;
      const result = validateDocumentChatProvider('ollama');
      expect(result.valid).toBe(false);
      expect(result.error).toBe('no_document_chat_provider_configured');
    });

    it('should fall back to groq when both groq and openai are available', () => {
      delete process.env.OLLAMA_HOST;
      delete process.env.GEMINI_API_KEY;
      delete process.env.HF_API_KEY;
      process.env.GROQ_API_KEY = 'test-key';
      process.env.OPENAI_API_KEY = 'test-key';
      const result = validateDocumentChatProvider('ollama');
      expect(result.valid).toBe(true);
      expect(result.provider).toBe('groq');
    });
  });
});
