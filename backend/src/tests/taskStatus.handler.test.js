const mongoose = require('mongoose');
const Task = require('../models/task.model');
const { TaskUpdateSchema } = require('../utils/validationSchemas');

describe('Task status schema enum', () => {
  const validStatuses = [
    'pending',
    'running',
    'retrying',
    'failed',
    'completed',
    'pending_approval',
    'rejected',
  ];

  test('defaults status to pending', () => {
    const task = new Task({ userId: new mongoose.Types.ObjectId() });
    expect(task.status).toBe('pending');
    expect(task.validateSync()).toBeUndefined();
  });

  test.each(validStatuses)('accepts "%s" in Task schema', (status) => {
    const task = new Task({
      userId: new mongoose.Types.ObjectId(),
      status,
    });
    const error = task.validateSync();
    expect(error).toBeUndefined();
  });

  test('rejects invalid status in Task schema', () => {
    const task = new Task({
      userId: new mongoose.Types.ObjectId(),
      status: 'unknown_status',
    });
    const error = task.validateSync();
    expect(error).toBeDefined();
    expect(error.errors.status).toBeDefined();
  });

  test.each(validStatuses)('accepts "%s" in TaskUpdateSchema', (status) => {
    const result = TaskUpdateSchema.safeParse({ status });
    expect(result.success).toBe(true);
  });

  test('rejects invalid status in TaskUpdateSchema', () => {
    const result = TaskUpdateSchema.safeParse({ status: 'unknown_status' });
    expect(result.success).toBe(false);
  });
});
