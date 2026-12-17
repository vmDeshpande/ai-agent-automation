const { rerunFromFailedStep } = require('../controllers/task.controller');
const Task = require('../models/task.model');

jest.mock('../models/task.model');

describe('rerunFromFailedStep controller', () => {
  let req;
  let res;

  const makeResult = (stepId, success) => ({
    stepId,
    success,
    toObject: () => ({ stepId, success }),
  });

  beforeEach(() => {
    jest.clearAllMocks();
    req = {
      user: { _id: 'user123' },
      params: { id: 'task123' },
      correlationId: 'correlation123',
    };
    res = {
      status: jest.fn().mockReturnThis(),
      json: jest.fn().mockReturnThis(),
    };
  });

  async function rerun(task) {
    Task.findById.mockResolvedValue(task);
    Task.create.mockImplementation(async (data) => ({ _id: 'newTask123', ...data }));
    await rerunFromFailedStep(req, res);
    return Task.create.mock.calls[0]?.[0];
  }

  it('starts at the failed branch step index and preserves preceding results', async () => {
    const taskData = await rerun({
      _id: 'task123',
      name: 'Branched workflow',
      userId: 'user123',
      status: 'failed',
      steps: [
        { stepId: 'condition' },
        { stepId: 'trueNode' },
        { stepId: 'falseNode' },
        { stepId: 'commonNode' },
      ],
      stepResults: [makeResult('condition', true), makeResult('falseNode', false)],
    });

    expect(taskData.currentStep).toBe(2);
    expect(taskData.stepResults).toEqual([
      { stepId: 'condition', success: true, replayedFromTaskId: 'task123' },
    ]);
  });

  it('keeps the workflow index for a linear failure', async () => {
    const taskData = await rerun({
      _id: 'task123',
      name: 'Linear workflow',
      userId: 'user123',
      status: 'failed',
      steps: [{ stepId: 'step0' }, { stepId: 'step1' }, { stepId: 'step2' }],
      stepResults: [makeResult('step0', true), makeResult('step1', false)],
    });

    expect(taskData.currentStep).toBe(1);
    expect(taskData.stepResults).toHaveLength(1);
    expect(taskData.stepResults[0].stepId).toBe('step0');
  });

  it('returns a client error when the failed result is absent from the workflow', async () => {
    const taskData = await rerun({
      _id: 'task123',
      name: 'Malformed workflow',
      userId: 'user123',
      status: 'failed',
      steps: [{ stepId: 'knownStep' }],
      stepResults: [makeResult('missingStep', false)],
    });

    expect(taskData).toBeUndefined();
    expect(res.status).toHaveBeenCalledWith(400);
    expect(res.json).toHaveBeenCalledWith({
      ok: false,
      error: 'failed_step_not_found_in_workflow',
    });
    expect(Task.create).not.toHaveBeenCalled();
  });
});
