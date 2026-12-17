const originalEnv = { ...process.env };

function createTaskModel(initialTask) {
  const state = structuredClone(initialTask);
  const Task = {};

  Task.findById = jest.fn(async () => structuredClone(state));
  Task.findOneAndUpdate = jest.fn(async (filter, update) => {
    if (String(filter._id) !== String(state._id) || filter.status !== state.status) return null;
    if (
      filter['metadata.claimToken'] !== undefined &&
      filter['metadata.claimToken'] !== state.metadata?.claimToken
    ) {
      return null;
    }

    Object.entries(update.$set || {}).forEach(([key, value]) => {
      if (key.includes('.')) {
        const [parent, child] = key.split('.');
        state[parent] = { ...(state[parent] || {}), [child]: value };
      } else {
        state[key] = value;
      }
    });
    Object.entries(update.$push || {}).forEach(([key, value]) => {
      state[key] = [...(state[key] || []), value];
    });
    return structuredClone(state);
  });
  Task.__state = state;
  return Task;
}

function loadQueue(task) {
  jest.resetModules();
  process.env = { ...originalEnv, WORKER_MAX_ATTEMPTS: '3' };
  const Task = createTaskModel(task);
  jest.doMock('../models/task.model', () => Task);
  jest.doMock('../agents/logger', () => ({ writeLog: jest.fn() }));
  return { queue: require('../agents/queueService'), Task };
}

function runningTask(overrides = {}) {
  return {
    _id: 'task-1',
    status: 'running',
    attempts: 1,
    startedAt: new Date('2026-01-01T00:00:00.000Z'),
    stepResults: [],
    retryHistory: [],
    metadata: { claimToken: 'claim-a' },
    ...overrides,
  };
}

afterEach(() => {
  process.env = { ...originalEnv };
  jest.resetModules();
});

describe('queueService.completeTask claim fencing', () => {
  test('completes a running task when the claim token matches', async () => {
    const { queue, Task } = loadQueue(runningTask());

    const result = await queue.completeTask('task-1', { success: true, claimToken: 'claim-a' });

    expect(result.status).toBe('completed');
    expect(Number.isNaN(new Date(result.completedAt).getTime())).toBe(false);
    expect(result.metadata.claimToken).toBeNull();
    expect(Task.findOneAndUpdate).toHaveBeenCalledWith(
      { _id: 'task-1', status: 'running', 'metadata.claimToken': 'claim-a' },
      expect.objectContaining({ $set: expect.objectContaining({ status: 'completed' }) }),
      { new: true }
    );
  });

  test('ignores completion after stale recovery requeued the task', async () => {
    const { queue, Task } = loadQueue(
      runningTask({ status: 'pending', startedAt: null, metadata: { claimToken: null } })
    );

    const result = await queue.completeTask('task-1', { success: true, claimToken: 'claim-a' });

    expect(result).toBeNull();
    expect(Task.findOneAndUpdate).not.toHaveBeenCalled();
    expect(Task.__state.status).toBe('pending');
  });

  test('ignores an old worker after a newer claim without archiving its results', async () => {
    const startedAt = new Date('2026-02-01T00:00:00.000Z');
    const newerResults = [{ stepId: 'new-attempt-step', success: false, output: 'new attempt' }];
    const { queue, Task } = loadQueue(
      runningTask({
        attempts: 2,
        startedAt,
        stepResults: newerResults,
        metadata: { claimToken: 'claim-b' },
      })
    );

    const result = await queue.completeTask('task-1', {
      success: false,
      claimToken: 'claim-a',
      error: 'old attempt failed',
    });

    expect(result).toBeNull();
    expect(Task.findOneAndUpdate).not.toHaveBeenCalled();
    expect(Task.__state).toMatchObject({
      status: 'running',
      attempts: 2,
      startedAt,
      stepResults: newerResults,
      retryHistory: [],
    });
    expect(Task.__state.metadata.claimToken).toBe('claim-b');
  });

  test('ignores completion after stale recovery marked the task terminally failed', async () => {
    const { queue, Task } = loadQueue(
      runningTask({ status: 'failed', metadata: { claimToken: null } })
    );

    const result = await queue.completeTask('task-1', { success: true, claimToken: 'claim-a' });

    expect(result).toBeNull();
    expect(Task.findOneAndUpdate).not.toHaveBeenCalled();
    expect(Task.__state.status).toBe('failed');
  });

  test('allows a legacy caller without a token only while the task is running', async () => {
    const { queue, Task } = loadQueue(runningTask());

    const result = await queue.completeTask('task-1', { success: true });

    expect(result.status).toBe('completed');
    expect(Task.findOneAndUpdate).toHaveBeenCalledWith(
      { _id: 'task-1', status: 'running' },
      expect.any(Object),
      { new: true }
    );
  });
});
