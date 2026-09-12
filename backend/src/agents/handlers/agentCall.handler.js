const { createStepResult } = require('../utils/stepResult');
const { interpolate } = require('../utils/interpolate');
const { runLLM } = require('../llmAdapter');
const { retrieveMemory, storeMemory } = require('../../services/memoryService');

function stripCodeFences(text) {
  const fence = /^```[a-zA-Z]*\n/;
  let cleaned = text.trim();
  if (fence.test(cleaned)) {
    cleaned = cleaned.replace(fence, '');
  }
  cleaned = cleaned.replace(/\n*```[a-zA-Z]*$/, '');
  return cleaned.trim();
}

function parseAgentResponse(rawText, agentName) {
  if (!rawText) {
    return {
      from: agentName,
      to: 'calling_workflow',
      type: 'agent_result',
      content: { result: '' },
    };
  }

  const text = stripCodeFences(rawText);

  try {
    const parsed = JSON.parse(text);
    if (
      parsed &&
      typeof parsed === 'object' &&
      !Array.isArray(parsed) &&
      typeof parsed.from === 'string' &&
      typeof parsed.to === 'string' &&
      typeof parsed.type === 'string' &&
      typeof parsed.content?.result === 'string'
    ) {
      return {
        from: parsed.from,
        to: parsed.to,
        type: parsed.type,
        content: { result: parsed.content.result },
      };
    }
  } catch {
    // fall through to plain-text fallback
  }

  return {
    from: agentName,
    to: 'calling_workflow',
    type: 'agent_result',
    content: { result: rawText },
  };
}

async function execute(step, context, agent, validatedStepId, timeoutMs) {
  const config = step.config || step;
  const inputPayload = interpolate(config.input || '', context);
  const waitForResponse = config.waitForResponse !== false;

  let finalPrompt = `You are ${agent?.name || 'a specialized AI agent'}.`;
  if (agent?.role) finalPrompt += ` Your role is ${agent.role}.`;
  if (agent?.objective) finalPrompt += `\nObjective: ${agent.objective}`;
  if (agent?.systemInstructions)
    finalPrompt += `\nStrict Instructions:\n${agent.systemInstructions}`;

  let memoryMetrics = null;
  if (config.useMemory && agent) {
    const memories = await retrieveMemory(
      agent,
      inputPayload,
      context?.userId,
      config.memoryTopK || 5
    );
    memoryMetrics = { useMemory: true, retrievedMemoriesCount: memories.length };
    if (memories.length > 0) {
      const memoryText = memories
        .map((m, i) => {
          try {
            const parsed = JSON.parse(m.content);
            return `Memory ${i + 1}:\nUser: ${parsed.user}\nAssistant: ${parsed.assistant}`;
          } catch {
            return m.content;
          }
        })
        .join('\n\n')
        .slice(0, 4000);
      finalPrompt += `\n\nMEMORY:\n${memoryText}`;
    }
  }

  finalPrompt += `\n\nUSER REQUEST:\n${inputPayload}`;

  finalPrompt += `\n\nCRITICAL OUTPUT FORMAT:
You are an automated microservice. You must respond ONLY with a raw, valid JSON object. Do not include markdown fences, greetings, or conversational text. Use this exact schema:
{
  "from": "${agent?.name || 'agent'}",
  "to": "calling_workflow",
  "type": "agent_result",
  "content": {
    "result": "your calculated answer and explanation here"
  }
}`;

  if (!waitForResponse) {
    return createStepResult({
      stepId: validatedStepId,
      type: 'agent_call',
      input: inputPayload,
      output: 'Asynchronous agent delegation is not currently supported.',
      success: false,
      executedBy: {
        agentId: agent?._id,
        agentName: agent?.name,
        provider: agent?.config?.provider,
        model: agent?.config?.model,
      },
    });
  }

  const llmRes = await runLLM(finalPrompt, {
    provider: agent?.config?.provider,
    model: agent?.config?.model,
    temperature: agent?.config?.temperature,
    ...config.options,
  });

  if (llmRes?.error) {
    return createStepResult({
      stepId: validatedStepId,
      type: 'agent_call',
      input: inputPayload,
      output: llmRes.error,
      error: llmRes.error,
      success: false,
      metrics: memoryMetrics,
      executedBy: {
        agentId: agent?._id,
        agentName: agent?.name,
        provider: agent?.config?.provider,
        model: agent?.config?.model,
      },
    });
  }

  const parsedOutput = parseAgentResponse(llmRes.text, agent?.name || 'agent');

  if (config.useMemory && agent && !llmRes.error) {
    await storeMemory(
      agent,
      JSON.stringify({
        user: inputPayload,
        assistant: JSON.stringify(parsedOutput.content),
      }),
      {
        taskId: context.taskId,
        workflowId: context.workflow?._id,
        type: 'conversation',
      }
    );
  }

  return createStepResult({
    stepId: validatedStepId,
    type: 'agent_call',
    input: inputPayload,
    output: parsedOutput,
    raw: llmRes?.raw,
    success: true,
    metrics: memoryMetrics,
    executedBy: {
      agentId: agent?._id,
      agentName: agent?.name,
      provider: agent?.config?.provider,
      model: agent?.config?.model,
    },
  });
}

module.exports = { execute, parseAgentResponse, stripCodeFences };
