const router = require('express').Router();
const { register, login, me } = require('../controllers/auth.controller');
const authMiddleware = require('../middleware/auth.middleware');
const { authLimiter } = require('../middleware/rateLimit.middleware');
const { validateBody } = require('../middleware/validate.middleware');
const { RegisterSchema, LoginSchema } = require('../utils/validationSchemas');

router.post('/register', authLimiter, validateBody(RegisterSchema), register);
router.post('/login', authLimiter, validateBody(LoginSchema), login);
router.get('/me', authMiddleware, me);

module.exports = router;
