import { Router } from 'express';
import * as github from '../controllers/githubController.js';
import { requireAuth } from '../middleware/auth.js';
import { githubSyncLimiter } from '../middleware/rateLimit.js';

const router = Router();

router.use(requireAuth);

router.get('/status', github.status);
router.get('/connect', github.connect);
router.get('/callback', github.callback);
router.post('/sync', githubSyncLimiter, github.sync);
router.delete('/link', github.unlink);

export default router;
