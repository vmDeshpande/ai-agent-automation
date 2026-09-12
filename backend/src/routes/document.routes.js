const express = require('express');
const router = express.Router();
const mongoose = require('mongoose');

const auth = require('../middleware/auth.middleware');
const { expensiveLimiter } = require('../middleware/rateLimit.middleware');

const {
  upload,
  uploadDocument,
  chatWithDocument,
  getDocument,
  deleteDocument,
  listDocuments,
} = require('../controllers/document.controller');

function validateObjectIdParam(paramName) {
  return (req, res, next) => {
    if (!mongoose.Types.ObjectId.isValid(req.params[paramName])) {
      return res.status(400).json({ ok: false, error: 'invalid_id' });
    }
    next();
  };
}

router.post('/upload', auth, expensiveLimiter, upload.single('file'), uploadDocument);
router.get('/', auth, listDocuments);
router.post('/chat', auth, expensiveLimiter, chatWithDocument);
router.delete('/:id', auth, validateObjectIdParam('id'), deleteDocument);
router.get('/:id', auth, validateObjectIdParam('id'), getDocument);

module.exports = router;
