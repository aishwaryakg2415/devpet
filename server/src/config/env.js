import 'dotenv/config';
import { createHash } from 'node:crypto';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const NODE_ENV = process.env.NODE_ENV || 'development';
const isProd = NODE_ENV === 'production';

const DEV_JWT_SECRET = 'dev-only-insecure-secret-do-not-use-in-prod';

function readJwtSecret() {
  const secret = process.env.JWT_SECRET;
  if (secret && secret !== 'change-me') return secret;
  if (isProd) throw new Error('JWT_SECRET must be set in production');
  return DEV_JWT_SECRET;
}

function readMongoUri() {
  const uri = process.env.MONGO_URI || 'memory';
  if (isProd && uri === 'memory') {
    throw new Error('MONGO_URI must point at a real database in production');
  }
  return uri;
}

/**
 * Key for encrypting stored GitHub tokens (32 bytes as 64 hex chars). Dev and
 * tests fall back to a key derived from the JWT secret; production must set it.
 */
function readTokenKey(jwtSecret) {
  const hex = process.env.TOKEN_ENCRYPTION_KEY;
  if (hex) {
    if (!/^[0-9a-f]{64}$/i.test(hex)) throw new Error('TOKEN_ENCRYPTION_KEY must be 64 hex characters');
    return Buffer.from(hex, 'hex');
  }
  if (isProd) throw new Error('TOKEN_ENCRYPTION_KEY must be set in production');
  return createHash('sha256').update(`devpet-token-key:${jwtSecret}`).digest();
}

const CLIENT_ORIGIN = process.env.CLIENT_ORIGIN || 'http://localhost:5173';

// The built React app, served by this server in production (one origin for site + API).
const DEFAULT_CLIENT_DIST = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../../client/dist');
const CLIENT_DIST = process.env.CLIENT_DIST ?? (isProd ? DEFAULT_CLIENT_DIST : '');

// How many proxies sit in front of the server, so rate limits see each visitor's real IP:
// 1 on Render alone, 2 when Vercel forwards /api to Render. 0 = not behind a proxy.
const TRUST_PROXY_HOPS = Number(process.env.TRUST_PROXY_HOPS ?? (isProd ? 1 : 0));
const JWT_SECRET = readJwtSecret();

export const env = Object.freeze({
  NODE_ENV,
  isProd,
  isTest: NODE_ENV === 'test',
  PORT: Number(process.env.PORT) || 5000,
  MONGO_URI: readMongoUri(),
  JWT_SECRET,
  JWT_EXPIRES_IN: process.env.JWT_EXPIRES_IN || '7d',
  CLIENT_ORIGIN,
  CLIENT_DIST,
  TRUST_PROXY_HOPS,
  TOKEN_ENCRYPTION_KEY: readTokenKey(JWT_SECRET),
  // Where links in emails (unsubscribe) reach the API. Through the client's proxy by default.
  PUBLIC_API_URL: process.env.PUBLIC_API_URL || `${CLIENT_ORIGIN}/api`,
  MAIL: Object.freeze({
    // e.g. smtp://user:pass@smtp.example.com:587 . Empty: dev saves emails to OUTBOX_DIR instead.
    SMTP_URL: process.env.SMTP_URL || '',
    FROM: process.env.MAIL_FROM || 'DevPet <no-reply@devpet.local>',
    OUTBOX_DIR: process.env.MAIL_OUTBOX_DIR || '.outbox',
  }),
  GITHUB: Object.freeze({
    CLIENT_ID: process.env.GITHUB_CLIENT_ID || '',
    CLIENT_SECRET: process.env.GITHUB_CLIENT_SECRET || '',
    // Must match the callback URL registered on the GitHub OAuth App. Through the
    // Vite proxy in dev, so the session cookie stays on the client's origin.
    CALLBACK_URL: process.env.GITHUB_CALLBACK_URL || `${CLIENT_ORIGIN}/api/github/callback`,
    get configured() {
      return Boolean(this.CLIENT_ID && this.CLIENT_SECRET);
    },
  }),
});
