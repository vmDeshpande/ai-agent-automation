const { parseLimit, DEFAULT_LIMIT, MAX_LIMIT } = require('../controllers/insights.controller');

describe('Insights Controller - Pagination Limits', () => {
  describe('parseLimit', () => {
    it('should return default limit when no query limit provided', () => {
      expect(parseLimit(undefined)).toBe(DEFAULT_LIMIT);
    });

    it('should return default limit when query limit is empty string', () => {
      expect(parseLimit('')).toBe(DEFAULT_LIMIT);
    });

    it('should return the parsed value when valid', () => {
      expect(parseLimit('50')).toBe(50);
    });

    it('should return default limit when value is NaN', () => {
      expect(parseLimit('abc')).toBe(DEFAULT_LIMIT);
    });

    it('should return default limit when value is less than 1', () => {
      expect(parseLimit('0')).toBe(DEFAULT_LIMIT);
      expect(parseLimit('-5')).toBe(DEFAULT_LIMIT);
    });

    it('should cap at MAX_LIMIT when value exceeds it', () => {
      expect(parseLimit('1000')).toBe(MAX_LIMIT);
      expect(parseLimit('99999')).toBe(MAX_LIMIT);
    });

    it('should allow MAX_LIMIT exactly', () => {
      expect(parseLimit(MAX_LIMIT.toString())).toBe(MAX_LIMIT);
    });

    it('should allow values just below MAX_LIMIT', () => {
      expect(parseLimit((MAX_LIMIT - 1).toString())).toBe(MAX_LIMIT - 1);
    });

    it('should handle string with leading/trailing whitespace', () => {
      expect(parseLimit('  50  ')).toBe(50);
    });

    it('should handle float values by flooring', () => {
      expect(parseLimit('50.9')).toBe(50);
    });
  });

  describe('constants', () => {
    it('should have default limit of 200', () => {
      expect(DEFAULT_LIMIT).toBe(200);
    });

    it('should have max limit of 500', () => {
      expect(MAX_LIMIT).toBe(500);
    });
  });
});
