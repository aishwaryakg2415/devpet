import cookieParser from 'cookie-parser';
import cors from 'cors';
import express from 'express';
import helmet from 'helmet';
import { env } from './config/env.js';
import { errorHandler, notFound } from './middleware/errorHandler.js';
import { apiLimiter } from './middleware/rateLimit.js';
import authRoutes from './routes/authRoutes.js';
import githubRoutes from './routes/githubRoutes.js';
import petRoutes from './routes/petRoutes.js';
import problemRoutes from './routes/problemRoutes.js';
import publicRoutes from './routes/publicRoutes.js';
import reminderRoutes from './routes/reminderRoutes.js';

/** Builds the Express app without starting a server, so tests can import it. */
export function createApp() {
  const app = express();

  // Behind a host's proxy (Render, Railway...) so rate limiting sees real client IPs.
  if (env.isProd) app.set('trust proxy', 1);

  app.use(helmet());
  app.use(cors({ origin: env.CLIENT_ORIGIN, credentials: true }));
  app.use(express.json({ limit: '10kb' }));
  app.use(cookieParser());

  app.get('/api/health', (req, res) => res.json({ status: 'ok' }));

  app.use('/api', apiLimiter);
  app.use('/api/auth', authRoutes);
  app.use('/api/pets', petRoutes);
  app.use('/api/problems', problemRoutes);
  app.use('/api/github', githubRoutes);
  app.use('/api/reminders', reminderRoutes);
  app.use('/api', publicRoutes);

  app.use(notFound);
  app.use(errorHandler);

  return app;
}
