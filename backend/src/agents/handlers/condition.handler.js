const { runLLM } = require('../llmAdapter');
const { createStepResult } = require('../utils/stepResult');
const { parseBooleanFromText } = require('../utils/booleanParser');

async function execute(step, context, agent, validatedStepId, timeoutMs) {
  const config = step.config || step;
  const output = String(context.last?.output || '');

  let evaluation = false;

  if (config.conditionType === 'contains') {
    evaluation = output.toLowerCase().includes(
      String(config.value || '')
        .toLowerCase()
        .trim()
    );
  } else if (config.conditionType === 'boolean') {
    const llmOptions = {
      provider: agent?.config?.provider,
      model: agent?.config?.model,
      temperature: 0,
      // Best-effort: keep the model output as short as possible.
      maxTokens: 1,
    };

    const aiResult = await runLLM(
      `Answer only true or false. Output exactly one word: true or false.\n${output}`,
      llmOptions
    );

    let parsed = parseBooleanFromText(aiResult?.text);

    // Re-prompt once with a stricter instruction if the initial response is ambiguous.
    if (parsed === null) {
      const retryResult = await runLLM(
        `Reply with ONLY one word: true or false. Do not include any other words or explanation.\n${output}`,
        llmOptions
      );
      parsed = parseBooleanFromText(retryResult?.text);
    }

    // Deterministically default to false when the model still does not return an exact boolean.
    evaluation = parsed === true;
  }

  return createStepResult({
    stepId: validatedStepId,
    type: 'condition',
    output: evaluation,
    branch: evaluation ? 'true' : 'false',
    success: true,
  });
}

module.exports = { execute };
