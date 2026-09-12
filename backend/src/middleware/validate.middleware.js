function validateBody(schema) {
  return (req, res, next) => {
    const result = schema.safeParse(req.body);
    if (!result.success) {
      const firstIssue = result.error.issues[0];
      const code = firstIssue?.message || 'invalid_input';
      if (code === 'invalid_status') {
        return res.status(400).json({ ok: false, error: 'invalid_status' });
      }
      return res.status(400).json({ ok: false, error: code });
    }
    req.body = result.data;
    next();
  };
}

function validateQuery(schema) {
  return (req, res, next) => {
    const result = schema.safeParse(req.query);
    if (!result.success) {
      const firstIssue = result.error.issues[0];
      return res.status(400).json({ ok: false, error: firstIssue?.message || 'invalid_input' });
    }
    req.query = result.data;
    next();
  };
}

function validateParams(schema) {
  return (req, res, next) => {
    const result = schema.safeParse(req.params);
    if (!result.success) {
      const firstIssue = result.error.issues[0];
      return res.status(400).json({ ok: false, error: firstIssue?.message || 'invalid_input' });
    }
    req.params = result.data;
    next();
  };
}

module.exports = { validateBody, validateQuery, validateParams };
