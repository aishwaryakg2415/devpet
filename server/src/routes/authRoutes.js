import { Router } from 'express';
import * as auth from '../controllers/authController.js';
import { requireAuth } from '../middleware/auth.js';
import { authLimiter, loginAccountLimiter } from '../middleware/rateLimit.js';
import { validate } from '../middleware/validate.js';
import { loginSchema, registerSchema } from '../validators/authSchemas.js';

const router = Router();

router.post('/register', authLimiter, validate({ body: registerSchema }), auth.register);
// Two limits: per IP (authLimiter) and per account (loginAccountLimiter, after validation).
router.post('/login', authLimiter, validate({ body: loginSchema }), loginAccountLimiter, auth.login);
router.post('/logout', auth.logout);
router.get('/me', requireAuth, auth.me);

export default router;
