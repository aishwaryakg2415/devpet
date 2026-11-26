import { Router } from 'express';
import { z } from 'zod';
import { DAILY_GOAL } from '../config/petConfig.js';
import { requireAuth } from '../middleware/auth.js';
import { validate } from '../middleware/validate.js';

export const dailyGoalField = z.number().int().min(DAILY_GOAL.MIN).max(DAILY_GOAL.MAX);

const router = Router();

router.use(requireAuth);

/** GET /api/preferences */
router.get('/', (req, res) => {
  res.json({ dailyGoal: req.user.dailyGoal ?? DAILY_GOAL.DEFAULT });
});

/** PATCH /api/preferences — { dailyGoal }. Today's quiz follows the new goal straight away. */
router.patch('/', validate({ body: z.object({ dailyGoal: dailyGoalField }) }), async (req, res) => {
  req.user.dailyGoal = req.body.dailyGoal;
  await req.user.save();
  res.json({ dailyGoal: req.user.dailyGoal, user: req.user });
});

export default router;
