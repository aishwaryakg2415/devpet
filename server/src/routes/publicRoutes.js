import { Router } from 'express';
import * as publicPages from '../controllers/publicController.js';

const router = Router();

// No requireAuth: these back the public Graveyard, Leaderboard and Live pages.
router.get('/graveyard', publicPages.getGraveyard);
router.get('/leaderboard', publicPages.getLeaderboard);
router.get('/feed', publicPages.getFeed);

export default router;
