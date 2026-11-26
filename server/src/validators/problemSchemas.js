import { z } from 'zod';

export const answerSchema = z.object({
  problemId: z.string().regex(/^[a-f\d]{24}$/i, 'Invalid problem id'),
  answerIndex: z.number().int().min(0).max(5),
});
