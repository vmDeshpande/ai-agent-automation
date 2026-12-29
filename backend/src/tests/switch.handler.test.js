const { execute, selectSwitchEdge } = require('../agents/handlers/switch.handler');

describe('Switch Handler', () => {
  it('should extract, lowercase, and trim the last output for the case value', async () => {
    const step = {};
    const context = { last: { output: '  BRANCH_A  ' } };
    const validatedStepId = 'switch-123';
    const result = await execute(step, context, null, validatedStepId, 5000);

    expect(result.success).toBe(true);
    expect(result.stepId).toBe('switch-123');
    expect(result.type).toBe('switch');
    expect(result.caseValue).toBe('branch_a');
  });
});

describe('selectSwitchEdge', () => {
  const billing = { source: 'route', target: 'billing', caseValue: ' Billing ' };
  const fallback = { source: 'route', target: 'other', caseValue: null };

  it.each([null, undefined, '', '   '])(
    'defers a %p fallback until cases are checked',
    (caseValue) => {
      const other = { ...fallback, caseValue };
      const edges = [other, billing];
      expect(selectSwitchEdge(edges, 'route', 'BILLING question')).toBe(billing);
      expect(selectSwitchEdge(edges, 'route', 'general')).toBe(other);
    }
  );

  it('preserves the order of matching cases and ignores other sources', () => {
    const question = { source: 'route', target: 'help', caseValue: 'question' };
    const unrelated = { ...billing, source: 'another' };
    const edges = [unrelated, billing, question, fallback];
    expect(selectSwitchEdge(edges, 'route', 'billing question')).toBe(billing);
    expect(selectSwitchEdge(edges, 'route', 'general')).toBe(fallback);
    expect(selectSwitchEdge([unrelated, billing], 'route', 'general')).toBeUndefined();
  });
});
