import cookieParser from 'cookie-parser';
import cors from 'cors';
import express from 'express';
import helmet from 'helmet';
import { env } from './config/env.js';
import { errorHandler, notFound } from './middleware/errorHandler.js';
import { apiLimiter } from './middleware/rateLimit.js';
import { serveClient } from './middleware/serveClient.js';
import authRoutes from './routes/authRoutes.js';
import githubRoutes from './routes/githubRoutes.js';
import petRoutes from './routes/petRoutes.js';
import preferenceRoutes from './routes/preferenceRoutes.js';
import problemRoutes from './routes/problemRoutes.js';
import publicRoutes from './routes/publicRoutes.js';
import reminderRoutes from './routes/reminderRoutes.js';

/**
 * Content-Security-Policy for every response, matching the client build's own
 * <meta> policy (both apply, so they must agree): only DevPet's own scripts,
 * and data:/blob: images for the html-to-image share card.
 */
const cspDirectives = {
  'default-src': ["'self'"],
  'script-src': ["'self'"],
  'style-src': ["'self'", "'unsafe-inline'"],
  'img-src': ["'self'", 'data:', 'blob:'],
  'font-src': ["'self'", 'data:'],
  'connect-src': ["'self'"],
  'object-src': ["'none'"],
  'base-uri': ["'self'"],
  'form-action': ["'self'"],
  'frame-ancestors': ["'self'"],
  // Only upgrade http->https when the site itself is served over https.
  'upgrade-insecure-requests': env.CLIENT_ORIGIN.startsWith('https://') ? [] : null,
};

/**
 * Builds the Express app without starting a server, so tests can import it.
 * `clientDist`: a built client/dist to serve alongside the API (production).
 */
export function createApp({ clientDist = env.CLIENT_DIST } = {}) {
  const app = express();

  // Behind hosting proxies (Render, or Vercel then Render), so rate limits see real client IPs.
  if (env.TRUST_PROXY_HOPS > 0) app.set('trust proxy', env.TRUST_PROXY_HOPS);

  app.use(helmet({ contentSecurityPolicy: { useDefaults: false, directives: cspDirectives } }));
  app.use(cors({ origin: env.CLIENT_ORIGIN, credentials: true }));
  app.use(express.json({ limit: '10kb' }));
  app.use(cookieParser());

  app.get('/api/health', (req, res) => res.json({ status: 'ok' }));

  app.use('/api', apiLimiter);
  app.use('/api/auth', authRoutes);
  app.use('/api/pets', petRoutes);
  app.use('/api/preferences', preferenceRoutes);
  app.use('/api/problems', problemRoutes);
  app.use('/api/github', githubRoutes);
  app.use('/api/reminders', reminderRoutes);
  app.use('/api', publicRoutes);

  const client = serveClient(clientDist);
  if (client) app.use(client);

  app.use(notFound);
  app.use(errorHandler);

  return app;
}
