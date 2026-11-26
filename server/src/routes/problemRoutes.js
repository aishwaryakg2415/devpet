import { Router } from 'express';
import * as problems from '../controllers/problemController.js';
import { requireAuth } from '../middleware/auth.js';
import { validate } from '../middleware/validate.js';
import { answerSchema } from '../validators/problemSchemas.js';

const router = Router();

router.use(requireAuth);

router.get('/today', problems.getToday);
router.post('/today/answer', validate({ body: answerSchema }), problems.answerToday);
router.post('/today/leetcode', problems.claimLeetcode);

export default router;
