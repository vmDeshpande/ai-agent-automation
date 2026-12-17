const { EventEmitter } = require('events');

function loadScheduler() {
  jest.resetModules();
  const changeStream = new EventEmitter();
  const Schedule = {
    find: jest.fn().mockResolvedValue([]),
    watch: jest.fn(() => changeStream),
  };
  const jobs = [];
  const cron = {
    schedule: jest.fn(() => {
      const job = { stop: jest.fn() };
      jobs.push(job);
      return job;
    }),
  };

  jest.doMock('node-cron', () => cron);
  jest.doMock('../models/schedule.model', () => Schedule);
  jest.doMock('../models/workflow.model', () => ({}));
  jest.doMock('../models/task.model', () => ({}));
  jest.doMock('mongoose', () => ({ connection: { readyState: 1 } }));

  return {
    changeStream,
    jobs,
    scheduler: require('../services/schedulerService'),
  };
}

describe('schedulerService change stream', () => {
  afterEach(() => {
    jest.resetModules();
    jest.restoreAllMocks();
  });

  test('stops and removes a registered job when a delete has no fullDocument', async () => {
    const { changeStream, scheduler } = loadScheduler();
    const job = scheduler.scheduleJob({
      _id: 'schedule-1',
      enabled: true,
      cron: '0 0 1 1 *',
    });
    await scheduler.start();

    changeStream.emit('change', {
      operationType: 'delete',
      fullDocument: null,
      documentKey: { _id: 'schedule-1' },
    });

    expect(job.stop).toHaveBeenCalledTimes(1);
    scheduler.stop();
    expect(job.stop).toHaveBeenCalledTimes(1);
  });

  test('handles a delete for an unknown schedule ID safely', async () => {
    const { changeStream, scheduler } = loadScheduler();
    await scheduler.start();

    expect(() =>
      changeStream.emit('change', {
        operationType: 'delete',
        documentKey: { _id: 'missing-schedule' },
      })
    ).not.toThrow();
  });

  test('returns safely for a non-delete event without a fullDocument', async () => {
    const { changeStream, jobs, scheduler } = loadScheduler();
    await scheduler.start();

    expect(() =>
      changeStream.emit('change', {
        operationType: 'update',
        fullDocument: null,
        documentKey: { _id: 'schedule-1' },
      })
    ).not.toThrow();
    expect(jobs).toHaveLength(0);
  });
});
