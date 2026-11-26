import { Router } from 'express';
import { z } from 'zod';
import * as reminders from '../controllers/reminderController.js';
import { requireAuth } from '../middleware/auth.js';
import { validate } from '../middleware/validate.js';

const router = Router();

// Public: unsubscribe links come from emails, so they work without logging in.
router.get('/unsubscribe', reminders.unsubscribeLink);
router.post('/unsubscribe', reminders.unsubscribeOneClick);

router.get('/settings', requireAuth, reminders.getSettings);
router.patch('/settings', requireAuth, validate({ body: z.object({ enabled: z.boolean() }) }), reminders.updateSettings);

export default router;
