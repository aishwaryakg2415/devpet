import react from '@vitejs/plugin-react';
import { defineConfig, loadEnv } from 'vite';

/**
 * Adds a strict Content-Security-Policy to the production index.html (not in
 * dev, where Vite's hot reload needs inline scripts). Even if a script ever
 * slipped into the page, it couldn't run or send data anywhere but DevPet's API.
 */
function contentSecurityPolicy(env) {
  // A separately hosted API/socket (VITE_API_URL, VITE_SOCKET_URL) must be allowed explicitly.
  const apiOrigins = [env.VITE_API_URL, env.VITE_SOCKET_URL]
    .filter(Boolean)
    .map((url) => new URL(url).origin)
    .flatMap((origin) => [origin, origin.replace(/^http/, 'ws')]);

  const policy = [
    "default-src 'self'",
    "script-src 'self'",
    "style-src 'self' 'unsafe-inline'", // React style={} attributes (sprites, card preview)
    "img-src 'self' data: blob:", // html-to-image renders the share card via data:/blob: URLs
    "font-src 'self' data:",
    `connect-src 'self' ${apiOrigins.join(' ')}`.trim(),
    "object-src 'none'",
    "base-uri 'self'",
    "form-action 'self'",
  ].join('; ');

  return {
    name: 'devpet-csp',
    apply: 'build',
    transformIndexHtml: () => [
      { tag: 'meta', attrs: { 'http-equiv': 'Content-Security-Policy', content: policy }, injectTo: 'head-prepend' },
    ],
  };
}

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd());
  // Where dev/preview forwards /api (like Vercel's rewrite does in production).
  const apiTarget = process.env.API_PROXY_TARGET || 'http://localhost:5000';
  return {
    plugins: [react(), contentSecurityPolicy(env)],
    server: {
      port: 5173,
      // Proxy API calls in dev so the auth cookie is same-origin (no CORS juggling).
      proxy: {
        '/api': apiTarget,
        // Live feed websocket (Socket.io), also through the proxy so it's same-origin.
        '/socket.io': { target: apiTarget, ws: true },
      },
    },
    test: {
      environment: 'jsdom',
      setupFiles: ['./src/test/setup.js'],
      restoreMocks: true,
    },
  };
});
