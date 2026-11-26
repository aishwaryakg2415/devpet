import { Router } from 'express';
import * as pets from '../controllers/petController.js';
import { requireAuth } from '../middleware/auth.js';
import { authLimiter } from '../middleware/rateLimit.js';
import { validate } from '../middleware/validate.js';
import { createPetSchema, joinSchema, keeperParamsSchema } from '../validators/petSchemas.js';

const router = Router();

router.use(requireAuth);

router.get('/me', pets.getMyPet);
router.post('/', validate({ body: createPetSchema }), pets.adoptPet);

// Sharing with friends. Joining is rate-limited like login, so codes can't be brute-forced.
router.post('/me/invite', pets.invite);
router.post('/join', authLimiter, validate({ body: joinSchema }), pets.join);
router.post('/me/leave', pets.leave);
router.delete('/me/keepers/:userId', validate({ params: keeperParamsSchema }), pets.removeKeeperFromPet);

export default router;
