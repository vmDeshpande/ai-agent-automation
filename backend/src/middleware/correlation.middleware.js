const crypto = require('crypto');

const HEADER_NAME = 'X-Correlation-ID';
const MAX_LENGTH = 64;
const VALID_PATTERN = /^[a-zA-Z0-9._-]+$/;

function isValidCorrelationId(id) {
  return (
    typeof id === 'string' && id.length > 0 && id.length <= MAX_LENGTH && VALID_PATTERN.test(id)
  );
}

function generateCorrelationId() {
  return crypto.randomUUID();
}

function correlationMiddleware(req, res, next) {
  let correlationId = req.headers['x-correlation-id'];

  if (!isValidCorrelationId(correlationId)) {
    correlationId = generateCorrelationId();
  }

  req.correlationId = correlationId;
  res.setHeader(HEADER_NAME, correlationId);
  next();
}

module.exports = {
  correlationMiddleware,
  isValidCorrelationId,
  generateCorrelationId,
  HEADER_NAME,
};
