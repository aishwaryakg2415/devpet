import rateLimit from 'express-rate-limit';
import { env } from '../config/env.js';

const FIFTEEN_MINUTES = 15 * 60 * 1000;

const common = {
  windowMs: FIFTEEN_MINUTES,
  standardHeaders: 'draft-7',
  legacyHeaders: false,
  skip: () => env.isTest,
  message: { error: { message: 'Too many requests, please slow down' } },
};

export const apiLimiter = rateLimit({ ...common, limit: 300 });

// Tighter limit on credential endpoints to slow down password guessing.
export const authLimiter = rateLimit({ ...common, limit: 20 });

/**
 * Failed logins per account (not per IP), so an attacker rotating IPs still
 * can't keep guessing one person's password. Successful logins don't count.
 * Runs after validation, so the email is already trimmed and lower-cased.
 * Exported as a factory so tests can exercise it (the shared limiters skip in tests).
 */
export function createLoginAccountLimiter(options = {}) {
  return rateLimit({
    ...common,
    limit: 10,
    skipSuccessfulRequests: true,
    keyGenerator: (req) => `login:${req.body.email}`,
    message: { error: { message: 'Too many failed attempts for this account. Try again in 15 minutes.' } },
    ...options,
  });
}

export const loginAccountLimiter = createLoginAccountLimiter();

// Each sync calls GitHub's search API (30 requests/min per token), so pace it per user.
export const githubSyncLimiter = rateLimit({
  ...common,
  windowMs: 10 * 60 * 1000,
  limit: 10,
  keyGenerator: (req) => `github-sync:${req.user.id}`,
  message: { error: { message: 'You can check GitHub up to 10 times per 10 minutes. Try again shortly.' } },
});
