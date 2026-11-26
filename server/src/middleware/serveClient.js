import { existsSync } from 'node:fs';
import path from 'node:path';
import express from 'express';

const ONE_YEAR_SECONDS = 365 * 24 * 60 * 60;

/**
 * Serves the built React app (client/dist) from the API server, so in
 * production the site and API share one origin: cookies, the live-feed
 * socket and the CSP all just work. Returns null when there's no build.
 *
 * - /assets/* are content-hashed by Vite, so they're cached for a year.
 * - Any other GET that wants HTML (e.g. /pet, /join/ABCD2345) gets index.html
 *   so React Router can handle it; index.html itself is never cached.
 * - /api and /socket.io are never answered with the app shell.
 */
export function serveClient(distDir) {
  const indexFile = distDir && path.join(distDir, 'index.html');
  if (!indexFile || !existsSync(indexFile)) return null;

  const router = express.Router();

  router.use(
    express.static(distDir, {
      index: false,
      setHeaders(res, filePath) {
        const immutable = filePath.includes(`${path.sep}assets${path.sep}`);
        res.setHeader('Cache-Control', immutable ? `public, max-age=${ONE_YEAR_SECONDS}, immutable` : 'no-cache');
      },
    }),
  );

  router.use((req, res, next) => {
    const isPageRequest =
      (req.method === 'GET' || req.method === 'HEAD') &&
      !req.path.startsWith('/api') &&
      !req.path.startsWith('/socket.io') &&
      req.accepts('html');
    if (!isPageRequest) return next();
    res.setHeader('Cache-Control', 'no-cache');
    res.sendFile(indexFile);
  });

  return router;
}
