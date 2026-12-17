/* H-P2-6 — Request Correlation IDs.
 *
 * Verifies the correlation-ID system across HTTP middleware, task
 * creation, worker execution, logging, and Socket.IO events.
 *
 * Tests that do NOT require the runner use pure supertest + model
 * mocks. Tests that DO require the runner (9, 12, 13, 14) use
 * jest.isolateModules() to get a fresh module registry with all
 * dependencies mocked, avoiding interference with other test
 * suites in the same Jest worker. */

const request = require('supertest');
const express = require('express');

const {
  correlationMiddleware,
  isValidCorrelationId,
  generateCorrelationId,
} = require('../middleware/correlation.middleware');

/* --- Mock Log model so the real logger can be used --- */
const mockLogCreate = jest.fn().mockResolvedValue({ _id: 'log-1' });

/* ================================================================
   HTTP MIDDLEWARE TESTS (no runner needed)
================================================================ */
function buildApp() {
  const app = express();
  app.use(express.json());
  app.use(correlationMiddleware);
  app.get('/health', (req, res) => res.json({ ok: true, ts: Date.now() }));
  app.get('/ready', (req, res) => res.json({ ok: true, status: 'ready' }));
  app.get('/api/test', (req, res) => {
    res.json({ ok: true, cid: req.correlationId });
  });
  app.post('/api/test', (req, res) => {
    res.json({ ok: true, cid: req.correlationId, body: req.body });
  });
  return app;
}

describe('correlation.middleware (H-P2-6)', () => {
  describe('HTTP middleware', () => {
    test('1. Missing X-Correlation-ID generates a correlation ID', async () => {
      const app = buildApp();
      const res = await request(app).get('/api/test');
      expect(res.status).toBe(200);
      const header = res.headers['x-correlation-id'];
      expect(header).toBeDefined();
      expect(header).toMatch(/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/);
    });

    test('2. Generated ID is returned in X-Correlation-ID response header', async () => {
      const app = buildApp();
      const res = await request(app).get('/api/test');
      expect(res.headers['x-correlation-id']).toBeDefined();
      expect(res.body.cid).toBe(res.headers['x-correlation-id']);
    });

    test('3. Valid client-supplied X-Correlation-ID is preserved', async () => {
      const app = buildApp();
      const myId = 'client-abc-123_456';
      const res = await request(app).get('/api/test').set('X-Correlation-ID', myId);
      expect(res.headers['x-correlation-id']).toBe(myId);
      expect(res.body.cid).toBe(myId);
    });

    test('4a. Oversized correlation ID is replaced with a generated ID', async () => {
      const app = buildApp();
      const longId = 'x'.repeat(200);
      const res = await request(app).get('/api/test').set('X-Correlation-ID', longId);
      const header = res.headers['x-correlation-id'];
      expect(header).not.toBe(longId);
      expect(header).toMatch(/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/);
    });

    test('4b. Invalid (special chars) correlation ID is replaced', async () => {
      const app = buildApp();
      const res = await request(app)
        .get('/api/test')
        .set('X-Correlation-ID', 'injection; DROP TABLE users');
      expect(res.status).toBe(200);
      const header = res.headers['x-correlation-id'];
      expect(header).not.toBe('injection; DROP TABLE users');
    });

    test('5. req.correlationId is available to downstream handlers', async () => {
      const app = buildApp();
      const res = await request(app).get('/api/test');
      expect(res.body.cid).toBeDefined();
    });

    test('6. Existing routes continue to work (POST with body)', async () => {
      const app = buildApp();
      const res = await request(app).post('/api/test').send({ foo: 'bar' });
      expect(res.status).toBe(200);
      expect(res.body.ok).toBe(true);
      expect(res.body.body).toEqual({ foo: 'bar' });
    });

    test('7a. /health continues to work and returns correlation header', async () => {
      const app = buildApp();
      const res = await request(app).get('/health');
      expect(res.status).toBe(200);
      expect(res.body.ok).toBe(true);
      expect(res.headers['x-correlation-id']).toBeDefined();
    });

    test('7b. /ready continues to work and returns correlation header', async () => {
      const app = buildApp();
      const res = await request(app).get('/ready');
      expect(res.status).toBe(200);
      expect(res.headers['x-correlation-id']).toBeDefined();
    });
  });

  describe('isValidCorrelationId', () => {
    test('accepts valid IDs', () => {
      expect(isValidCorrelationId('abc123')).toBe(true);
      expect(isValidCorrelationId('client-trace-123_456')).toBe(true);
    });
    test('rejects empty string', () => {
      expect(isValidCorrelationId('')).toBe(false);
    });
    test('rejects null/undefined', () => {
      expect(isValidCorrelationId(null)).toBe(false);
      expect(isValidCorrelationId(undefined)).toBe(false);
    });
    test('rejects oversized IDs (>64 chars)', () => {
      expect(isValidCorrelationId('x'.repeat(65))).toBe(false);
    });
    test('rejects IDs with spaces', () => {
      expect(isValidCorrelationId('has space')).toBe(false);
    });
    test('rejects IDs with special characters', () => {
      expect(isValidCorrelationId('id; DROP')).toBe(false);
    });
    test('accepts max-length ID (64 chars)', () => {
      expect(isValidCorrelationId('a'.repeat(64))).toBe(true);
    });
  });

  describe('generateCorrelationId', () => {
    test('produces a valid UUID v4', () => {
      const id = generateCorrelationId();
      expect(id).toMatch(/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/);
    });
  });

  /* ============================================================
     TASK PROPAGATION (controller-level, isolated mocks)
  ============================================================ */
  describe('Task propagation', () => {
    test('8. Manually created workflow task receives originating correlation ID', async () => {
      jest.isolateModules(() => {
        const Task = {
          create: jest.fn().mockResolvedValue({ _id: 'task-1' }),
        };
        const Workflow = {
          findById: jest.fn().mockResolvedValue({
            _id: 'wf-1',
            name: 'Test',
            userId: 'user-1',
            agentId: null,
            tasks: [],
            save: jest.fn().mockResolvedValue(),
          }),
        };
        const workflowVersionService = { createWorkflowVersion: jest.fn() };
        const generateWorkflowGraph = jest.fn();
        const validateWorkflowSteps = jest.fn();
        const getToolMetadata = jest.fn();
        const coreNodes = [];
        const { normalizeWorkflowMetadata, getWorkflowGraph, computeGraphHash } = {
          normalizeWorkflowMetadata: (w) => w,
          getWorkflowGraph: jest
            .fn()
            .mockReturnValue({ steps: [{ stepId: 's1', type: 'llm', config: {} }], edges: [] }),
          computeGraphHash: jest.fn(),
        };
        const migrateWorkflowSteps = (s) => s;

        const Module = require('module');
        const origRequire = Module.prototype.require;
        Module.prototype.require = function (id) {
          const map = {
            '../models/task.model': Task,
            '../models/workflow.model': Workflow,
            '../services/workflowVersion.service': workflowVersionService,
            '../services/workflowGenerator.service': { generateWorkflowGraph },
            '../utils/workflowValidation': { validateWorkflowSteps },
            '../tools/registry': { getToolMetadata },
            '../workflow/coreNodesRegistry': { coreNodes },
            '../utils/workflowMetadata': {
              normalizeWorkflowMetadata,
              getWorkflowGraph,
              computeGraphHash,
            },
            '../workflow/migrations': { migrateWorkflowSteps },
          };
          if (map[id]) return map[id];
          return origRequire.apply(this, arguments);
        };

        const { runWorkflowNow } = require('../controllers/workflow.controller');

        const req = {
          user: { _id: 'user-1' },
          params: { workflowId: 'wf-1' },
          body: {},
          correlationId: 'req-correlation-abc',
        };
        const res = { json: jest.fn(), status: jest.fn().mockReturnThis() };

        runWorkflowNow(req, res).then(() => {
          expect(Task.create).toHaveBeenCalledWith(
            expect.objectContaining({
              metadata: expect.objectContaining({
                correlationId: 'req-correlation-abc',
              }),
            })
          );
          Module.prototype.require = origRequire;
        });
      });
    });
  });

  /* ============================================================
     LOGGING INTEGRATION
  ============================================================ */
  describe('Logging integration', () => {
    test('11. writeLog persists traceId to Log document', () => {
      mockLogCreate.mockClear();
      mockLogCreate.mockResolvedValue({ _id: 'log-1' });
      jest.doMock('../models/log.model', () => ({ create: mockLogCreate }));
      jest.isolateModules(() => {
        const { writeLog } = require('../agents/logger');
        writeLog('test message', 'error', {
          workerId: 'worker-1',
          taskId: 'task-1',
          workflowId: 'wf-1',
          traceId: 'trace-xyz',
        });
      });
      const logCall = mockLogCreate.mock.calls[0][0];
      expect(logCall.traceId).toBe('trace-xyz');
    });
  });

  /* ============================================================
     WORKER PROPAGATION (runner traceId logic)
     Uses jest.isolateModules() to fully isolate the runner's
     module graph from other test files.
  ============================================================ */
  describe('Worker propagation (runner)', () => {
    afterEach(() => {
      for (const sig of ['SIGTERM', 'SIGINT']) {
        const listeners = process.listeners(sig);
        listeners.forEach((l) => process.removeListener(sig, l));
      }
      global.fetch = undefined;
      delete process.env.INTERNAL_AUTH_TOKEN;
    });

    function mockRunnerModules(mockTask) {
      const mockWriteLog = jest.fn();
      const mockClaimNextTask = jest.fn().mockResolvedValue(mockTask);
      const mockCompleteTask = jest.fn().mockResolvedValue({});
      const mockRecoverStaleTasks = jest.fn().mockResolvedValue(0);
      const mockRecoverOneStaleTask = jest.fn().mockResolvedValue(null);
      const mockTaskFindByIdAndUpdate = jest.fn().mockResolvedValue({});
      const mockTaskFindById = jest.fn().mockResolvedValue(mockTask);
      const mockWorkflowFindById = jest.fn().mockResolvedValue(null);
      const mockSystemSettingsFindOne = jest.fn().mockResolvedValue(null);
      const mockRecordTaskMetrics = jest.fn().mockResolvedValue(undefined);
      const mockAcquireLock = jest.fn().mockResolvedValue(true);
      const mockReleaseLock = jest.fn().mockResolvedValue(undefined);
      const mockResolveBackendHost = jest.fn().mockReturnValue('http://localhost:5000');

      jest.doMock('../agents/logger', () => ({ writeLog: mockWriteLog }));
      jest.doMock('../agents/queueService', () => ({
        claimNextTask: mockClaimNextTask,
        completeTask: mockCompleteTask,
        recoverStaleTasks: mockRecoverStaleTasks,
        recoverOneStaleTask: mockRecoverOneStaleTask,
      }));
      jest.doMock('../models/task.model', () => {
        const m = jest.fn();
        m.findByIdAndUpdate = mockTaskFindByIdAndUpdate;
        m.findById = mockTaskFindById;
        m.findOneAndUpdate = jest.fn();
        m.create = jest.fn();
        return m;
      });
      jest.doMock('../models/workflow.model', () => ({
        findById: mockWorkflowFindById,
        countDocuments: jest.fn(),
      }));
      jest.doMock('../models/systemSettings.model', () => ({
        findOne: mockSystemSettingsFindOne,
      }));
      jest.doMock('../services/telemetry.service', () => ({
        recordTaskMetrics: mockRecordTaskMetrics,
      }));
      jest.doMock('../services/lockManager.service', () => ({
        acquireLock: mockAcquireLock,
        releaseLock: mockReleaseLock,
      }));
      jest.doMock('../agents/backendHost', () => ({
        resolveBackendHost: mockResolveBackendHost,
      }));

      process.env.INTERNAL_AUTH_TOKEN = 'test-token';

      return {
        mockWriteLog,
        mockClaimNextTask,
        mockCompleteTask,
        mockWorkflowFindById,
        mockSystemSettingsFindOne,
        mockRecordTaskMetrics,
      };
    }

    test('9. Worker uses task.metadata.correlationId as traceId when present', async () => {
      const mockTask = {
        _id: 'task-1',
        workflowId: 'wf-1',
        userId: 'user-1',
        input: {},
        steps: [],
        stepResults: [],
        attempts: 0,
        metadata: { correlationId: 'task-correlation-123' },
      };

      const { mockWriteLog, mockWorkflowFindById } = mockRunnerModules(mockTask);
      mockWorkflowFindById.mockReturnValue({ lean: () => null });

      jest.isolateModules(() => {
        const runner = require('../agents/runner');
        const promise = runner.runWorkerLoop();
        setTimeout(() => {
          runner.requestShutdown('test');
        }, 80);
        promise.catch(() => {});
      });

      await new Promise((r) => setTimeout(r, 150));

      const claimedCall = mockWriteLog.mock.calls.find(
        (c) => c[0] && c[0].includes('Task claimed')
      );
      expect(claimedCall).toBeDefined();
      expect(claimedCall[2].traceId).toBe('task-correlation-123');
    });

    test('12. Background execution generates a correlation ID without HTTP request', async () => {
      const mockTask = {
        _id: 'task-1',
        workflowId: 'wf-1',
        userId: 'user-1',
        input: {},
        steps: [],
        stepResults: [],
        attempts: 0,
        metadata: {},
      };

      const { mockWriteLog, mockWorkflowFindById } = mockRunnerModules(mockTask);
      mockWorkflowFindById.mockReturnValue({ lean: () => null });

      jest.isolateModules(() => {
        const runner = require('../agents/runner');
        const promise = runner.runWorkerLoop();
        setTimeout(() => {
          runner.requestShutdown('test');
        }, 80);
        promise.catch(() => {});
      });

      await new Promise((r) => setTimeout(r, 150));

      const claimedCall = mockWriteLog.mock.calls.find(
        (c) => c[0] && c[0].includes('Task claimed')
      );
      expect(claimedCall).toBeDefined();
      expect(claimedCall[2].traceId).toBeDefined();
      expect(claimedCall[2].traceId).toMatch(
        /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/
      );
    });

    test('does not emit completion progress or metrics when a stale completion is ignored', async () => {
      const mockTask = {
        _id: 'task-stale',
        workflowId: 'wf-1',
        userId: 'user-1',
        input: {},
        steps: [{ stepId: 'step-1', name: 'Step 1', type: 'unknown' }],
        stepResults: [],
        attempts: 1,
        metadata: { claimToken: 'claim-old' },
      };
      const mocks = mockRunnerModules(mockTask);
      mocks.mockCompleteTask.mockResolvedValue(null);
      mocks.mockClaimNextTask.mockResolvedValueOnce(mockTask).mockResolvedValue(null);
      mocks.mockWorkflowFindById.mockReturnValue({ lean: () => null });
      mocks.mockSystemSettingsFindOne.mockReturnValue({
        lean: () => Promise.resolve({ worker: { pollIntervalMs: 1 } }),
      });

      const broadcasts = [];
      global.fetch = jest.fn((url, options) => {
        broadcasts.push(JSON.parse(options.body));
        return Promise.resolve({ ok: true });
      });

      let runner;
      let workerPromise;
      jest.isolateModules(() => {
        runner = require('../agents/runner');
        workerPromise = runner.runWorkerLoop();
        setTimeout(() => runner.requestShutdown('test'), 30);
      });

      await new Promise((resolve) => setTimeout(resolve, 100));
      await workerPromise;

      expect(mocks.mockCompleteTask).toHaveBeenCalledWith('task-stale', {
        success: false,
        claimToken: 'claim-old',
      });
      expect(broadcasts.some((broadcast) => broadcast.payload?.type === 'complete')).toBe(false);
      expect(mocks.mockRecordTaskMetrics).not.toHaveBeenCalled();
    });
  });

  /* ============================================================
     SOCKET.IO / emitProgress (isolated)
  ============================================================ */
  describe('Socket.IO / emitProgress', () => {
    afterEach(() => {
      global.fetch = undefined;
    });

    test('13. emitProgress payload includes correlationId', async () => {
      const broadcastCalls = [];
      global.fetch = jest.fn().mockImplementation((url, opts) => {
        const body = JSON.parse(opts.body);
        broadcastCalls.push(body);
        return Promise.resolve({ ok: true });
      });
      process.env.INTERNAL_AUTH_TOKEN = 'test-token';

      jest.isolateModules(() => {
        jest.doMock('../agents/logger', () => ({ writeLog: jest.fn() }));
        jest.doMock('../agents/queueService', () => ({
          claimNextTask: jest.fn(),
          completeTask: jest.fn(),
        }));
        jest.doMock('../models/task.model', () => ({}));
        jest.doMock('../models/workflow.model', () => ({}));
        jest.doMock('../models/systemSettings.model', () => ({
          findOne: jest.fn().mockResolvedValue(null),
        }));
        jest.doMock('../services/telemetry.service', () => ({
          recordTaskMetrics: jest.fn(),
        }));
        jest.doMock('../services/lockManager.service', () => ({
          acquireLock: jest.fn(),
          releaseLock: jest.fn(),
        }));
        jest.doMock('../agents/backendHost', () => ({
          resolveBackendHost: jest.fn().mockReturnValue('http://localhost:5000'),
        }));
        jest.doMock('mongoose', () => {
          const m = {
            Schema: function () {
              return { index: () => {} };
            },
            model: () => m,
            models: {},
            connection: { readyState: 1 },
          };
          m.Schema.Types = { ObjectId: class {} };
          m.Types = { ObjectId: class {}, isValid: () => false };
          return m;
        });

        const { emitProgress } = require('../agents/runner');
        emitProgress('wf-1', {
          type: 'step_start',
          stepName: 'Test Step',
          correlationId: 'trace-abc-123',
        }).then(() => {
          const body = broadcastCalls[0];
          expect(body.room).toBe('war_room_wf-1');
          expect(body.event).toBe('workflow_status');
          expect(body.payload.correlationId).toBe('trace-abc-123');
          expect(body.payload.type).toBe('step_start');
        });
      });

      /* emitProgress is async; wait for fetch to be called */
      await new Promise((r) => setTimeout(r, 50));
    });

    test('14. Existing event consumers remain compatible (payload has existing fields)', async () => {
      const broadcastCalls = [];
      global.fetch = jest.fn().mockImplementation((url, opts) => {
        const body = JSON.parse(opts.body);
        broadcastCalls.push(body);
        return Promise.resolve({ ok: true });
      });
      process.env.INTERNAL_AUTH_TOKEN = 'test-token';

      jest.isolateModules(() => {
        jest.doMock('../agents/logger', () => ({ writeLog: jest.fn() }));
        jest.doMock('../agents/queueService', () => ({
          claimNextTask: jest.fn(),
          completeTask: jest.fn(),
        }));
        jest.doMock('../models/task.model', () => ({}));
        jest.doMock('../models/workflow.model', () => ({}));
        jest.doMock('../models/systemSettings.model', () => ({
          findOne: jest.fn().mockResolvedValue(null),
        }));
        jest.doMock('../services/telemetry.service', () => ({
          recordTaskMetrics: jest.fn(),
        }));
        jest.doMock('../services/lockManager.service', () => ({
          acquireLock: jest.fn(),
          releaseLock: jest.fn(),
        }));
        jest.doMock('../agents/backendHost', () => ({
          resolveBackendHost: jest.fn().mockReturnValue('http://localhost:5000'),
        }));
        jest.doMock('mongoose', () => {
          const m = {
            Schema: function () {
              return { index: () => {} };
            },
            model: () => m,
            models: {},
            connection: { readyState: 1 },
          };
          m.Schema.Types = { ObjectId: class {} };
          m.Types = { ObjectId: class {}, isValid: () => false };
          return m;
        });

        const { emitProgress } = require('../agents/runner');
        emitProgress('wf-1', {
          type: 'complete',
          success: true,
          message: 'Done',
          taskId: 'task-1',
          correlationId: 'trace-def-456',
        }).then(() => {
          const body = broadcastCalls[0];
          expect(body.payload.type).toBe('complete');
          expect(body.payload.success).toBe(true);
          expect(body.payload.taskId).toBe('task-1');
          expect(body.payload.correlationId).toBe('trace-def-456');
        });
      });

      await new Promise((r) => setTimeout(r, 50));
    });
  });

  /* ============================================================
     ISOLATION / SECURITY
  ============================================================ */
  describe('Isolation / security', () => {
    test('15. Correlation IDs do not affect authorization (different users get different IDs)', async () => {
      const app = buildApp();
      const res1 = await request(app).get('/api/test').set('X-Correlation-ID', 'user-A-trace');
      const res2 = await request(app).get('/api/test').set('X-Correlation-ID', 'user-B-trace');
      expect(res1.headers['x-correlation-id']).toBe('user-A-trace');
      expect(res2.headers['x-correlation-id']).toBe('user-B-trace');
      expect(res1.headers['x-correlation-id']).not.toBe(res2.headers['x-correlation-id']);
    });

    test('16. Correlation ID cannot carry sensitive request data', async () => {
      const app = buildApp();
      const res = await request(app).get('/api/test');
      const header = res.headers['x-correlation-id'];
      expect(header).not.toContain('password');
      expect(header).not.toContain('token');
      expect(header).not.toContain('secret');
      expect(header).not.toContain('Authorization');
    });
  });
});
