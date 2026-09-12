const router = require('express').Router();
const authMiddleware = require('../middleware/auth.middleware');
const { validateBody } = require('../middleware/validate.middleware');
const { TaskUpdateSchema, TaskApproveSchema } = require('../utils/validationSchemas');
const mongoose = require('mongoose');

const {
  createTask,
  listTasks,
  getTask,
  updateTask,
  deleteTask,
  approveTask,
  rejectTask,
  resumeTask,
  rerunFromFailedStep,
} = require('../controllers/task.controller');

function validateObjectIdParam(paramName) {
  return (req, res, next) => {
    if (!mongoose.Types.ObjectId.isValid(req.params[paramName])) {
      return res.status(400).json({ ok: false, error: 'invalid_id' });
    }
    next();
  };
}

router.post('/', authMiddleware, createTask);
router.get('/', authMiddleware, listTasks);
router.get('/:id', authMiddleware, validateObjectIdParam('id'), getTask);
router.put(
  '/:id',
  authMiddleware,
  validateObjectIdParam('id'),
  validateBody(TaskUpdateSchema),
  updateTask
);
router.delete('/:id', authMiddleware, validateObjectIdParam('id'), deleteTask);

router.post(
  '/:id/approve',
  authMiddleware,
  validateObjectIdParam('id'),
  validateBody(TaskApproveSchema),
  approveTask
);
router.post(
  '/:id/reject',
  authMiddleware,
  validateObjectIdParam('id'),
  validateBody(TaskApproveSchema),
  rejectTask
);
router.post(
  '/:id/resume',
  authMiddleware,
  validateObjectIdParam('id'),
  validateBody(TaskApproveSchema),
  resumeTask
);
router.post(
  '/:id/rerun-from-failed',
  authMiddleware,
  validateObjectIdParam('id'),
  rerunFromFailedStep
);

module.exports = router;
