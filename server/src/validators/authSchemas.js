import { z } from 'zod';
import { isValidTimeZone } from '../utils/day.js';

const email = z.string().trim().toLowerCase().pipe(z.email({ error: 'Enter a valid email address' }).max(254));

// The browser's IANA timezone (e.g. "Asia/Kolkata"); decides where the user's day ends.
const timezone = z.string().max(64).refine(isValidTimeZone, 'Unknown timezone').optional();

export const registerSchema = z.object({
  email,
  // bcrypt only uses the first 72 bytes, so longer passwords are rejected outright.
  password: z
    .string()
    .min(8, 'Password must be at least 8 characters')
    .max(72, 'Password must be at most 72 characters'),
  timezone,
});

export const loginSchema = z.object({
  email,
  password: z.string().min(1, 'Password is required').max(72),
  timezone,
});
