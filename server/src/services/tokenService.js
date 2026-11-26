import { createHmac, timingSafeEqual } from 'node:crypto';
import jwt from 'jsonwebtoken';
import { env } from '../config/env.js';

export const AUTH_COOKIE = 'devpet_token';

const SEVEN_DAYS_MS = 7 * 24 * 60 * 60 * 1000;

export function signToken(userId) {
  return jwt.sign({ sub: String(userId) }, env.JWT_SECRET, { expiresIn: env.JWT_EXPIRES_IN });
}

/** Returns the user id from a valid token, or null for a missing/invalid/expired one. */
export function verifyToken(token) {
  if (!token) return null;
  try {
    return jwt.verify(token, env.JWT_SECRET).sub ?? null;
  } catch {
    return null;
  }
}

const cookieOptions = {
  httpOnly: true,
  secure: env.isProd,
  sameSite: 'lax',
  path: '/',
};

export function setAuthCookie(res, token) {
  res.cookie(AUTH_COOKIE, token, { ...cookieOptions, maxAge: SEVEN_DAYS_MS });
}

export function clearAuthCookie(res) {
  res.clearCookie(AUTH_COOKIE, cookieOptions);
}

/**
 * Unsubscribe links: "<userId>.<HMAC>". Not a JWT and signed with a derived
 * key, so a link from an email can never be used as a login session. They
 * don't expire: an old email's unsubscribe link should keep working.
 */
const unsubscribeKey = () => createHmac('sha256', env.JWT_SECRET).update('devpet:unsubscribe').digest();

const unsubscribeSignature = (userId) =>
  createHmac('sha256', unsubscribeKey()).update(String(userId)).digest('base64url');

export function signUnsubscribeToken(userId) {
  return `${userId}.${unsubscribeSignature(userId)}`;
}

/** Returns the user id from a valid unsubscribe token, or null. */
export function verifyUnsubscribeToken(token) {
  const [userId, signature] = String(token ?? '').split('.');
  if (!/^[a-f\d]{24}$/i.test(userId ?? '') || !signature) return null;
  const expected = Buffer.from(unsubscribeSignature(userId));
  const actual = Buffer.from(signature);
  return expected.length === actual.length && timingSafeEqual(expected, actual) ? userId : null;
}
