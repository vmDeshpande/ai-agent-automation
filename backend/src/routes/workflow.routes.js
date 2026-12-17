const router = require('express').Router();
const authMiddleware = require('../middleware/auth.middleware');
const { expensiveLimiter } = require('../middleware/rateLimit.middleware');
const { validateBody } = require('../middleware/validate.middleware');
const { CreateWorkflowSchema } = require('../utils/validationSchemas');
const mongoose = require('mongoose');

const {
  listWorkflows,
  getWorkflow,
  updateWorkflow,
  deleteWorkflow,
  addTaskToWorkflow,
  assignAgent,
  runWorkflowNow,
  runWorkflowPartial,
  updateWorkflowSteps,
  exportWorkflow,
  cloneWorkflow,
  getNodeDefinitions,
  generateWorkflowAI,
} = require('../controllers/workflow.controller');

const {
  listWorkflowVersions,
  getWorkflowVersion,
  rollbackWorkflow,
} = require('../controllers/workflowVersion.controller');

// Issue #283 — Variables CRUD + overview aggregator.
const {
  listVariables,
  replaceVariables,
  deleteVariable,
} = require('../controllers/workflowVariables.controller');
const { getWorkflowOverview } = require('../controllers/workflowOverview.controller');

// Require auth for all workflow routes
router.use(authMiddleware);

function validateObjectIdParam(paramName) {
  return (req, res, next) => {
    if (!mongoose.Types.ObjectId.isValid(req.params[paramName])) {
      return res.status(400).json({ ok: false, error: 'invalid_id' });
    }
    next();
  };
}

router.post('/', validateBody(CreateWorkflowSchema), createWorkflow);
router.get('/', listWorkflows);

// IMPORTANT: specific routes FIRST
router.get('/node-definitions', getNodeDefinitions);
router.post('/generate-ai', expensiveLimiter, generateWorkflowAI);
router.get('/:workflowId/export', validateObjectIdParam('workflowId'), exportWorkflow);
router.put('/:workflowId/steps', validateObjectIdParam('workflowId'), updateWorkflowSteps);
router.post('/:workflowId/add-task', validateObjectIdParam('workflowId'), addTaskToWorkflow);
router.put('/:workflowId/assign-agent', validateObjectIdParam('workflowId'), assignAgent);
router.post(
  '/:workflowId/run',
  expensiveLimiter,
  validateObjectIdParam('workflowId'),
  runWorkflowNow
);
router.post(
  '/:workflowId/run-partial',
  expensiveLimiter,
  validateObjectIdParam('workflowId'),
  runWorkflowPartial
);

// Workflow Version History endpoints
router.get('/:id/versions', validateObjectIdParam('id'), listWorkflowVersions);
router.get(
  '/:id/versions/:versionId',
  validateObjectIdParam('id'),
  validateObjectIdParam('versionId'),
  getWorkflowVersion
);
router.post(
  '/:id/rollback/:versionId',
  validateObjectIdParam('id'),
  validateObjectIdParam('versionId'),
  rollbackWorkflow
);

// Action endpoints
router.post('/:id/clone', validateObjectIdParam('id'), cloneWorkflow);

// Issue #283 — overview aggregator + variables CRUD. Must be declared
// before the generic `:id` GET so Express doesn't redirect an
// `/overview` request into `getWorkflow`.
router.get('/:id/overview', getWorkflowOverview);
router.get('/:id/variables', listVariables);
router.put('/:id/variables', replaceVariables);
router.delete('/:id/variables/:name', deleteVariable);

// THEN the generic ID routes
router.get('/:id', validateObjectIdParam('id'), getWorkflow);
router.put('/:id', validateObjectIdParam('id'), updateWorkflow);
router.delete('/:id', validateObjectIdParam('id'), deleteWorkflow);

module.exports = router;
