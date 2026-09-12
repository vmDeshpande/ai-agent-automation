const { interpolate } = require('../utils/interpolate');
const { createStepResult } = require('../utils/stepResult');

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function parseRecipients(recipients) {
  if (!recipients || typeof recipients !== 'string') return [];

  return recipients
    .split(',')
    .map((r) => r.trim())
    .filter((r) => r.length > 0);
}

function validateRecipients(recipients, allowedDomains) {
  const errors = [];
  const valid = [];

  for (const recipient of recipients) {
    if (!EMAIL_REGEX.test(recipient)) {
      errors.push({ recipient, reason: 'invalid_format' });
      continue;
    }

    if (allowedDomains && allowedDomains.length > 0) {
      const domain = recipient.split('@')[1].toLowerCase();
      const isAllowed = allowedDomains.some(
        (d) => domain === d.toLowerCase() || domain.endsWith(`.${d.toLowerCase()}`)
      );

      if (!isAllowed) {
        errors.push({ recipient, reason: 'domain_not_allowed' });
        continue;
      }
    }

    valid.push(recipient);
  }

  return { valid, errors };
}

async function execute(step, context, agent, validatedStepId, timeoutMs) {
  const config = step.config || step;
  const nodemailer = require('nodemailer');

  const rawRecipients = interpolate(config.to || '', context);
  const allRecipients = parseRecipients(rawRecipients);

  const allowedDomains = process.env.EMAIL_ALLOWED_DOMAINS
    ? parseRecipients(process.env.EMAIL_ALLOWED_DOMAINS)
    : [];

  const { valid, errors } = validateRecipients(allRecipients, allowedDomains);

  if (errors.length > 0) {
    return createStepResult({
      stepId: validatedStepId,
      type: 'email',
      input: rawRecipients,
      output: `Invalid recipients: ${errors.map((e) => `${e.recipient} (${e.reason})`).join(', ')}`,
      error: errors.map((e) => `${e.recipient} (${e.reason})`).join(', '),
      success: false,
    });
  }

  if (valid.length === 0) {
    return createStepResult({
      stepId: validatedStepId,
      type: 'email',
      input: rawRecipients,
      output: 'No valid recipients provided',
      error: 'no_valid_recipients',
      success: false,
    });
  }

  const transporter = nodemailer.createTransport({
    host: process.env.EMAIL_HOST || process.env.MAIL_HOST,
    port: Number(process.env.EMAIL_PORT || process.env.MAIL_PORT || 587),
    auth: {
      user: process.env.EMAIL_USER || process.env.MAIL_USER,
      pass: process.env.EMAIL_PASS || process.env.MAIL_PASS,
    },
  });

  const info = await transporter.sendMail({
    from: process.env.EMAIL_FROM || process.env.EMAIL_USER,
    to: valid.join(', '),
    subject: interpolate(config.subject || '', context),
    text: interpolate(config.text || '', context),
    html: interpolate(config.html || '', context),
  });

  const hasRejected = info?.rejected && info.rejected.length > 0;

  return createStepResult({
    stepId: validatedStepId,
    type: 'email',
    output: {
      messageId: info?.messageId,
      accepted: info?.accepted,
      rejected: info?.rejected,
    },
    error: hasRejected ? `Email rejected for recipients: ${info.rejected.join(', ')}` : undefined,
    success: !hasRejected,
  });
}

module.exports = { execute, parseRecipients, validateRecipients };
