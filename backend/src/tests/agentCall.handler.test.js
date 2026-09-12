const {
  execute,
  parseAgentResponse,
  stripCodeFences,
} = require('../agents/handlers/agentCall.handler');
const llmAdapter = require('../agents/llmAdapter');

jest.mock('../agents/llmAdapter');

describe('Agent Call Handler (A2A Phase 2)', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('should enforce structured JSON messaging and call the LLM', async () => {
    llmAdapter.runLLM.mockResolvedValue({
      text: '{"from": "Specialist Data Bot", "to": "calling_workflow", "type": "agent_result", "content": {"result": "Data analyzed."}}',
      success: true,
    });

    const mockStep = {
      id: 'step_1',
      type: 'agent_call',
      config: {
        input: 'Analyze this data',
      },
    };

    const mockContext = { taskId: 'test-task-123' };

    const mockAgent = {
      _id: 'agent_456',
      name: 'Specialist Data Bot',
      role: 'Data Analyst',
    };

    const result = await execute(mockStep, mockContext, mockAgent, 'step_1', 30000);

    expect(llmAdapter.runLLM).toHaveBeenCalledTimes(1);
    expect(result.success).toBe(true);
    expect(result.type).toBe('agent_call');
    expect(typeof result.output).toBe('object');
    expect(result.output.from).toBe('Specialist Data Bot');
    expect(result.output.content.result).toBe('Data analyzed.');
  });

  it('should handle LLM failures gracefully', async () => {
    llmAdapter.runLLM.mockResolvedValue({
      error: 'API Rate Limit Exceeded',
      success: false,
    });

    const mockStep = { config: { input: 'Ping' } };
    const result = await execute(mockStep, {}, null, 'step_2', 30000);

    expect(result.success).toBe(false);
    expect(result.output).toBe('API Rate Limit Exceeded');
  });
});

describe('parseAgentResponse', () => {
  it('should parse valid JSON output with correct schema', () => {
    const raw =
      '{"from": "Bot", "to": "calling_workflow", "type": "agent_result", "content": {"result": "Hello"}}';
    const result = parseAgentResponse(raw, 'FallbackAgent');

    expect(result.from).toBe('Bot');
    expect(result.to).toBe('calling_workflow');
    expect(result.type).toBe('agent_result');
    expect(result.content).toEqual({ result: 'Hello' });
  });

  it('should strip ```json code fences and parse', () => {
    const raw =
      '```json\n{"from": "Bot", "to": "calling_workflow", "type": "agent_result", "content": {"result": "Hello"}}\n```';
    const result = parseAgentResponse(raw, 'FallbackAgent');

    expect(result.from).toBe('Bot');
    expect(result.content.result).toBe('Hello');
  });

  it('should strip uppercase ```JSON code fences', () => {
    const raw =
      '```JSON\n{"from": "Bot", "to": "calling_workflow", "type": "agent_result", "content": {"result": "Hello"}}\n```';
    const result = parseAgentResponse(raw, 'FallbackAgent');

    expect(result.from).toBe('Bot');
    expect(result.content.result).toBe('Hello');
  });

  it('should strip plain ``` code fences', () => {
    const raw =
      '```\n{"from": "Bot", "to": "calling_workflow", "type": "agent_result", "content": {"result": "Hello"}}\n```';
    const result = parseAgentResponse(raw, 'FallbackAgent');

    expect(result.from).toBe('Bot');
    expect(result.content.result).toBe('Hello');
  });

  it('should handle leading and trailing whitespace', () => {
    const raw =
      '  \n  {"from": "Bot", "to": "calling_workflow", "type": "agent_result", "content": {"result": "Hello"}}  \n  ';
    const result = parseAgentResponse(raw, 'FallbackAgent');

    expect(result.from).toBe('Bot');
    expect(result.content.result).toBe('Hello');
  });

  it('should fall back to plain text when JSON is invalid', () => {
    const raw = 'Sorry, I could not complete the task.';
    const result = parseAgentResponse(raw, 'FallbackAgent');

    expect(result.from).toBe('FallbackAgent');
    expect(result.to).toBe('calling_workflow');
    expect(result.type).toBe('agent_result');
    expect(result.content).toEqual({ result: 'Sorry, I could not complete the task.' });
  });

  it('should fall back to plain text when parsed JSON does not match schema', () => {
    const raw = '{"some_field": "some_value"}';
    const result = parseAgentResponse(raw, 'FallbackAgent');

    expect(result.from).toBe('FallbackAgent');
    expect(result.content).toEqual({ result: '{"some_field": "some_value"}' });
  });

  it('should fall back to plain text when content.result is not a string', () => {
    const raw =
      '{"from": "Bot", "to": "calling_workflow", "type": "agent_result", "content": {"result": 123}}';
    const result = parseAgentResponse(raw, 'FallbackAgent');

    expect(result.from).toBe('FallbackAgent');
    expect(result.content).toEqual({ result: raw });
  });

  it('should fall back to plain text when content is missing', () => {
    const raw = '{"from": "Bot", "to": "calling_workflow", "type": "agent_result"}';
    const result = parseAgentResponse(raw, 'FallbackAgent');

    expect(result.from).toBe('FallbackAgent');
    expect(result.content).toEqual({ result: raw });
  });

  it('should handle empty string output', () => {
    const result = parseAgentResponse('', 'FallbackAgent');

    expect(result.from).toBe('FallbackAgent');
    expect(result.to).toBe('calling_workflow');
    expect(result.type).toBe('agent_result');
    expect(result.content).toEqual({ result: '' });
  });

  it('should handle null/undefined output', () => {
    const result = parseAgentResponse(null, 'FallbackAgent');

    expect(result.content).toEqual({ result: '' });
  });

  it('should fall back to plain text for arrays', () => {
    const raw = '[1, 2, 3]';
    const result = parseAgentResponse(raw, 'FallbackAgent');

    expect(result.content).toEqual({ result: '[1, 2, 3]' });
  });

  it('should fall back to plain text for JSON null', () => {
    const raw = 'null';
    const result = parseAgentResponse(raw, 'FallbackAgent');

    expect(result.content).toEqual({ result: 'null' });
  });

  it('should preserve the original agent name in fallback mode', () => {
    const raw = '{"incomplete_json';
    const result = parseAgentResponse(raw, 'MyAgent');

    expect(result.from).toBe('MyAgent');
    expect(result.content).toEqual({ result: '{"incomplete_json' });
  });

  it('should handle multi-line text content in result field', () => {
    const raw =
      '{"from": "Bot", "to": "calling_workflow", "type": "agent_result", "content": {"result": "Line 1\\nLine 2"}}';
    const result = parseAgentResponse(raw, 'FallbackAgent');

    expect(result.content.result).toBe('Line 1\nLine 2');
  });
});

describe('stripCodeFences', () => {
  it('should remove ```json fence from start', () => {
    const text = '```json\n{"key": "value"}';
    expect(stripCodeFences(text)).toBe('{"key": "value"}');
  });

  it('should remove ``` fence from start and end', () => {
    const text = '```\n{"key": "value"}\n```';
    expect(stripCodeFences(text)).toBe('{"key": "value"}');
  });

  it('should handle text with no fences', () => {
    const text = '{"key": "value"}';
    expect(stripCodeFences(text)).toBe('{"key": "value"}');
  });

  it('should trim leading/trailing whitespace', () => {
    const text = '  \n{"key": "value"}  \n  ';
    expect(stripCodeFences(text)).toBe('{"key": "value"}');
  });
});
