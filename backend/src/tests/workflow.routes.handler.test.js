describe('workflow.routes module loading', () => {
  const originalJwtSecret = process.env.JWT_SECRET;

  beforeAll(() => {
    if (!process.env.JWT_SECRET) {
      process.env.JWT_SECRET = 'test-jwt-secret';
    }
  });

  afterAll(() => {
    if (originalJwtSecret === undefined) {
      delete process.env.JWT_SECRET;
    } else {
      process.env.JWT_SECRET = originalJwtSecret;
    }
  });

  test('loads workflow router without ReferenceError and wires POST / to createWorkflow', () => {
    const workflowController = require('../controllers/workflow.controller');
    const workflowRouter = require('../routes/workflow.routes');

    expect(typeof workflowController.createWorkflow).toBe('function');

    const postRootLayer = workflowRouter.stack.find(
      (layer) => layer.route && layer.route.path === '/' && layer.route.methods.post
    );

    expect(postRootLayer).toBeDefined();

    const handlers = postRootLayer.route.stack.map((s) => s.handle);
    expect(handlers).toContain(workflowController.createWorkflow);
  });
});
