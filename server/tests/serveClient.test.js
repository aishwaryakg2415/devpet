import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import request from 'supertest';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createApp } from '../src/app.js';

// A fake client/dist, like `vite build` produces.
let dist;
let app;
beforeAll(() => {
  dist = mkdtempSync(path.join(tmpdir(), 'devpet-dist-'));
  mkdirSync(path.join(dist, 'assets'));
  writeFileSync(path.join(dist, 'index.html'), '<!doctype html><div id="root"></div>');
  writeFileSync(path.join(dist, 'assets', 'index-abc123.js'), 'console.log("app")');
  writeFileSync(path.join(dist, 'favicon.svg'), '<svg/>');
  app = createApp({ clientDist: dist });
});
afterAll(() => rmSync(dist, { recursive: true, force: true }));

describe('serving the built client (production)', () => {
  it('serves the app shell at / and for deep links React Router handles', async () => {
    for (const route of ['/', '/pet', '/join/ABCD2345', '/settings']) {
      const res = await request(app).get(route).set('Accept', 'text/html');
      expect(res.status).toBe(200);
      expect(res.text).toContain('<div id="root">');
      expect(res.headers['cache-control']).toBe('no-cache');
    }
  });

  it('caches hashed assets for a year, other files not at all', async () => {
    const asset = await request(app).get('/assets/index-abc123.js');
    expect(asset.status).toBe(200);
    expect(asset.headers['cache-control']).toContain('immutable');
    expect((await request(app).get('/favicon.svg')).headers['cache-control']).toBe('no-cache');
  });

  it('never answers API or socket paths with the app shell', async () => {
    const api = await request(app).get('/api/nope').set('Accept', 'text/html');
    expect(api.status).toBe(404);
    expect(api.body.error.message).toMatch(/not found/i);
    expect((await request(app).get('/api/health')).body).toEqual({ status: 'ok' });
  });

  it('serves pages with the same strict CSP the client build uses', async () => {
    const csp = (await request(app).get('/').set('Accept', 'text/html')).headers['content-security-policy'];
    expect(csp).toContain("script-src 'self'");
    expect(csp).toContain("img-src 'self' data: blob:");
    expect(csp).not.toContain('https:');
  });

  it('is off when there is no build', async () => {
    const plain = createApp({ clientDist: path.join(dist, 'missing') });
    expect((await request(plain).get('/').set('Accept', 'text/html')).status).toBe(404);
  });
});
