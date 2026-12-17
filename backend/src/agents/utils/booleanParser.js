/**
 * Parses an AI response into a strict boolean.
 * Accepts exact "true" or "false" (case-insensitive, with optional surrounding
 * whitespace and trailing punctuation). Returns null for ambiguous or negated text.
 *
 * @param {unknown} text
 * @returns {boolean | null}
 */
function parseBooleanFromText(text) {
  if (typeof text !== 'string') return null;
  const normalized = text.trim().toLowerCase();
  if (/^true[\s.!?]*$/.test(normalized)) return true;
  if (/^false[\s.!?]*$/.test(normalized)) return false;
  return null;
}

module.exports = { parseBooleanFromText };
