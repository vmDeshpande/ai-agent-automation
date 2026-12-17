/* Issue #314 — Workflow exceeding 50 steps fails instead of silently succeeding. */

const originalEnv = { ...process.env };

function buildLinearWorkflow(stepCount) {
  const steps = [];
  const edges = [];
  for (let i = 1; i <= stepCount; i++) {
    steps.push({ id: `step-${i}`, type: 'delay', durationMs: 0 });
    if (i < stepCount) {
      edges.push({ source: `step-${i}`, target: `step-${i + 1}` });
    }
  }
  return { _id: 'wf-1', metadata: { steps, edges } };
}

function setupRunnerTest(workflowDoc) {
  jest.resetModules();

  const completeTask = jest.fn().mockResolvedValue(null);
  let claimed = false;
  const claimNextTask = jest.fn().mockImplementation(async () => {
    if (claimed) return null;
    claimed = true;
    return {
      _id: 'task-1',
      workflowId: 'wf-1',
      agentId: { _id: 'agent-1', name: 'TestAgent' },
      stepResults: [],
      input: {},
    };
  });

  const findByIdAndUpdate = jest.fn().mockResolvedValue({});

  jest.doMock('../agents/queueService', () => ({
    claimNextTask,
    completeTask,
  }));
  jest.doMock('../models/task.model', () => {
    const m = jest.fn();
    m.findByIdAndUpdate = findByIdAndUpdate;
    return m;
  });
  jest.doMock('../models/workflow.model', () => ({
    findById: jest.fn().mockReturnValue({ lean: jest.fn().mockResolvedValue(workflowDoc) }),
  }));
  jest.doMock('../models/systemSettings.model', () => ({
    findOne: jest.fn().mockReturnValue({ lean: jest.fn().mockResolvedValue({ pollIntervalMs: 1 }) }),
  }));
  jest.doMock('../services/telemetry.service', () => ({
    recordTaskMetrics: jest.fn().mockResolvedValue(undefined),
  }));
  jest.doMock('../services/lockManager.service', () => ({
    acquireLock: jest.fn().mockResolvedValue(true),
    releaseLock: jest.fn().mockResolvedValue(true),
  }));
  jest.doMock('../agents/logger', () => ({
    writeLog: jest.fn(),
  }));
  jest.doMock('../agents/executor', () => ({
    executeStep: jest.fn().mockImplementation(async (step) => ({
      stepId: step.id,
      type: step.type,
      input: 'ok',
      output: 'ok',
      success: true,
      timestamp: new Date(),
    })),
  }));
  jest.doMock('axios', () => ({
    post: jest.fn().mockResolvedValue({ data: {} }),
  }));
  jest.doMock('mongoose', () => {
    const m = {
      Schema: function () {
        return { index: () => {} };
      },
      model: () => m,
      models: {},
      Types: { ObjectId: class {} },
      connection: { readyState: 1 },
    };
    m.Schema.Types = { ObjectId: class {} };
    return m;
  });

  const runner = require('../agents/runner');
  claimNextTask.mockImplementation(async () => {
    if (claimed) {
      runner.requestShutdown('test-done');
      return null;
    }
    claimed = true;
    return {
      _id: 'task-1',
      workflowId: 'wf-1',
      agentId: { _id: 'agent-1', name: 'TestAgent' },
      stepResults: [],
      input: {},
    };
  });

  return { runner, completeTask, findByIdAndUpdate };
}

beforeEach(() => {
  process.env = { ...originalEnv };
  process.env.MONGO_URI = 'mongodb://localhost:27017/test';
  process.env.JWT_SECRET = 'x'.repeat(40);
  process.env.INTERNAL_AUTH_TOKEN = 'a'.repeat(20);
});

afterEach(() => {
  process.env = { ...originalEnv };
  jest.resetModules();
  for (const sig of ['SIGTERM', 'SIGINT']) {
    const listeners = process.listeners(sig);
    listeners.forEach((l) => process.removeListener(sig, l));
  }
});

describe('runner step limit enforcement (#314)', () => {
  test('fails task when workflow branch exceeds 50 steps', async () => {
    const { runner, completeTask, findByIdAndUpdate } = setupRunnerTest(buildLinearWorkflow(51));
    await runner.runWorkerLoop();

    expect(completeTask).toHaveBeenCalledWith('task-1', { success: false });
    const stepLimitPush = findByIdAndUpdate.mock.calls.find(
      ([, update]) => update?.$push?.stepResults?.input === 'Step Limit Validation'
    );
    expect(stepLimitPush).toBeDefined();
    expect(stepLimitPush[1].$push.stepResults.success).toBe(false);
    expect(stepLimitPush[1].$push.stepResults.output).toContain('exceeded maximum step limit (50)');
  });

  test('completes task successfully when workflow has exactly 50 steps', async () => {
    const { runner, completeTask } = setupRunnerTest(buildLinearWorkflow(50));
    await runner.runWorkerLoop();

    expect(completeTask).toHaveBeenCalledWith('task-1', { success: true });
  });
});
