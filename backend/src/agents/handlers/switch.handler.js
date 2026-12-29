const { createStepResult } = require('../utils/stepResult');

async function execute(step, context, agent, validatedStepId, timeoutMs) {
  const value = String(context.last?.output || '')
    .toLowerCase()
    .trim();

  return createStepResult({
    stepId: validatedStepId,
    type: 'switch',
    output: value,
    caseValue: value,
    success: true,
  });
}

function selectSwitchEdge(edges, source, caseValue) {
  const normalize = (value) =>
    String(value ?? '')
      .toLowerCase()
      .trim();
  const value = normalize(caseValue);
  let fallback;
  for (const edge of edges) {
    if (edge.source !== source) continue;
    const label = normalize(edge.caseValue);
    if (!label) {
      fallback ??= edge;
    } else if (value.includes(label)) {
      return edge;
    }
  }
  return fallback;
}

module.exports = { execute, selectSwitchEdge };
