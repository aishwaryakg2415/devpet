import { z } from 'zod';
import { DAILY_GOAL, PET_NAME, SHARING, SPECIES } from '../config/petConfig.js';

export const createPetSchema = z.object({
  name: z
    .string()
    .trim()
    .min(PET_NAME.MIN, 'Give your pet a name')
    .max(PET_NAME.MAX, `Name must be at most ${PET_NAME.MAX} characters`),
  species: z.enum(SPECIES, { error: `Species must be one of: ${SPECIES.join(', ')}` }),
  // Asked during adoption: how many daily questions the owner wants (also in Settings).
  dailyGoal: z.number().int().min(DAILY_GOAL.MIN).max(DAILY_GOAL.MAX).optional(),
});

// Allow spaces/dashes a person might add when typing; the service normalises them away.
export const joinSchema = z.object({
  code: z.string().trim().min(SHARING.CODE_LENGTH, 'Enter the full invite code').max(SHARING.CODE_LENGTH + 4),
});

export const keeperParamsSchema = z.object({
  userId: z.string().regex(/^[a-f\d]{24}$/i, 'Invalid user id'),
});
