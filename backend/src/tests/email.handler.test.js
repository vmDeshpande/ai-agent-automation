const {
  execute,
  parseRecipients,
  validateRecipients,
} = require('../agents/handlers/email.handler');

jest.mock('nodemailer', () => ({
  createTransport: jest.fn().mockReturnValue({
    sendMail: jest.fn().mockResolvedValue({
      messageId: 'mock-id-123',
      accepted: ['test@example.com'],
    }),
  }),
}));

const nodemailer = require('nodemailer');

describe('Email Handler - Recipient Validation', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  /* parseRecipients tests */
  describe('parseRecipients', () => {
    it('should parse a single recipient', () => {
      expect(parseRecipients('test@example.com')).toEqual(['test@example.com']);
    });

    it('should parse comma-separated recipients', () => {
      expect(parseRecipients('a@example.com, b@example.com')).toEqual([
        'a@example.com',
        'b@example.com',
      ]);
    });

    it('should handle empty string', () => {
      expect(parseRecipients('')).toEqual([]);
    });

    it('should handle null/undefined', () => {
      expect(parseRecipients(null)).toEqual([]);
      expect(parseRecipients(undefined)).toEqual([]);
    });

    it('should handle non-string input', () => {
      expect(parseRecipients(123)).toEqual([]);
    });

    it('should trim whitespace around recipients', () => {
      expect(parseRecipients('  a@example.com  ,  b@example.com  ')).toEqual([
        'a@example.com',
        'b@example.com',
      ]);
    });

    it('should filter empty entries', () => {
      expect(parseRecipients('a@example.com,,b@example.com')).toEqual([
        'a@example.com',
        'b@example.com',
      ]);
    });
  });

  describe('validateRecipients', () => {
    it('should accept valid email addresses', () => {
      const { valid, errors } = validateRecipients(['user@example.com'], []);
      expect(valid).toEqual(['user@example.com']);
      expect(errors).toEqual([]);
    });

    it('should reject invalid email format', () => {
      const { valid, errors } = validateRecipients(['not-an-email'], []);
      expect(valid).toEqual([]);
      expect(errors).toEqual([{ recipient: 'not-an-email', reason: 'invalid_format' }]);
    });

    it('should reject emails with spaces in the address', () => {
      const { valid, errors } = validateRecipients(['user name@example.com'], []);
      expect(valid).toEqual([]);
      expect(errors.length).toBe(1);
      expect(errors[0].reason).toBe('invalid_format');
    });

    it('should reject empty strings as recipients', () => {
      const { valid } = validateRecipients([''], []);
      expect(valid).toEqual([]);
    });

    it('should enforce allowed domains when configured', () => {
      const { valid, errors } = validateRecipients(
        ['user@example.com', 'attacker@evil.com'],
        ['example.com']
      );
      expect(valid).toEqual(['user@example.com']);
      expect(errors).toEqual([{ recipient: 'attacker@evil.com', reason: 'domain_not_allowed' }]);
    });

    it('should allow subdomains of allowed domains', () => {
      const { valid, errors } = validateRecipients(['user@mail.example.com'], ['example.com']);
      expect(valid).toEqual(['user@mail.example.com']);
      expect(errors).toEqual([]);
    });

    it('should allow any domain when no allowedDomains configured', () => {
      const { valid, errors } = validateRecipients(['user@example.com', 'user@other.com'], []);
      expect(valid).toEqual(['user@example.com', 'user@other.com']);
      expect(errors).toEqual([]);
    });

    it('should handle mixed valid and invalid recipients', () => {
      const { valid, errors } = validateRecipients(
        ['user@example.com', 'not-valid', 'other@example.org'],
        ['example.com']
      );
      expect(valid).toEqual(['user@example.com']);
      expect(errors).toEqual([
        { recipient: 'not-valid', reason: 'invalid_format' },
        { recipient: 'other@example.org', reason: 'domain_not_allowed' },
      ]);
    });

    it('should handle case-insensitive domain matching', () => {
      const { valid, errors } = validateRecipients(['user@EXAMPLE.com'], ['example.com']);
      expect(valid).toEqual(['user@EXAMPLE.com']);
      expect(errors).toEqual([]);
    });

    it('should handle case-insensitive allowed domains', () => {
      const { valid, errors } = validateRecipients(['user@example.com'], ['EXAMPLE.COM']);
      expect(valid).toEqual(['user@example.com']);
      expect(errors).toEqual([]);
    });
  });
});

describe('Email Handler - Execute with Validation', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    delete process.env.EMAIL_ALLOWED_DOMAINS;
  });

  it('should execute successfully with valid recipient', async () => {
    const step = { config: { to: 'test@example.com', subject: 'Hello' } };
    const result = await execute(step, {}, null, 'email-123', 5000);

    expect(result.success).toBe(true);
    expect(result.type).toBe('email');
    expect(result.output.messageId).toBe('mock-id-123');
  });

  it('should fail when recipient has invalid format', async () => {
    const step = { config: { to: 'not-an-email', subject: 'Hello' } };
    const result = await execute(step, {}, null, 'email-123', 5000);

    expect(result.success).toBe(false);
    expect(result.error).toContain('invalid_format');
  });

  it('should fail when no valid recipients provided', async () => {
    const step = { config: { to: '', subject: 'Hello' } };
    const result = await execute(step, {}, null, 'email-123', 5000);

    expect(result.success).toBe(false);
    expect(result.error).toBe('no_valid_recipients');
  });

  it('should reject recipient from non-allowed domain', async () => {
    process.env.EMAIL_ALLOWED_DOMAINS = 'example.com';
    const step = { config: { to: 'attacker@evil.com', subject: 'Hello' } };
    const result = await execute(step, {}, null, 'email-123', 5000);

    expect(result.success).toBe(false);
    expect(result.error).toContain('domain_not_allowed');
  });

  it('should pass interpolation to recipients', async () => {
    const step = { config: { to: '{{to}}', subject: 'Hello' } };
    const context = { to: 'test@example.com' };
    const result = await execute(step, context, null, 'email-123', 5000);

    expect(result.success).toBe(true);
    expect(nodemailer.createTransport().sendMail).toHaveBeenCalledWith(
      expect.objectContaining({ to: 'test@example.com' })
    );
  });

  it('should not call sendMail when all recipients are invalid', async () => {
    const step = { config: { to: 'not-an-email', subject: 'Hello' } };
    const result = await execute(step, {}, null, 'email-123', 5000);

    expect(result.success).toBe(false);
    expect(nodemailer.createTransport().sendMail).not.toHaveBeenCalled();
  });
});
