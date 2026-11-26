/**
 * Captures README screenshots of a running DevPet into docs/screenshots/.
 *
 *   npm run dev:server   (and)   npm run dev:client
 *   node tools/screenshots.mjs                # uses http://localhost:5173
 *   APP_URL=https://staging.example.com node tools/screenshots.mjs
 *
 * Drives your installed Chrome or Edge headlessly (set BROWSER_PATH to use
 * another). It signs up a throwaway demo account with a random password, so
 * run it against a dev or staging server, not production.
 */
import { randomBytes } from 'node:crypto';
import { existsSync } from 'node:fs';
import { mkdir } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import puppeteer from 'puppeteer-core';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const OUT_DIR = path.join(ROOT, 'docs', 'screenshots');
const APP_URL = (process.env.APP_URL || 'http://localhost:5173').replace(/\/$/, '');

const BROWSERS = [
  process.env.BROWSER_PATH,
  'C:/Program Files/Google/Chrome/Application/chrome.exe',
  'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
  '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
  '/usr/bin/google-chrome',
  '/usr/bin/chromium',
].filter(Boolean);

const DESKTOP = { width: 1280, height: 860, deviceScaleFactor: 1 };
const PHONE = { width: 390, height: 844, deviceScaleFactor: 2, isMobile: true, hasTouch: true };

function findBrowser() {
  const found = BROWSERS.find((p) => existsSync(p));
  if (!found) throw new Error('No Chrome/Edge found. Set BROWSER_PATH to a Chromium-based browser.');
  return found;
}

/** Calls the API from inside the page, so the session cookie is the page's own. */
function api(page, method, url, body) {
  return page.evaluate(
    async (m, u, b) => {
      const res = await fetch(u, {
        method: m,
        headers: { 'Content-Type': 'application/json' },
        body: b ? JSON.stringify(b) : undefined,
      });
      return { status: res.status, body: await res.json().catch(() => null) };
    },
    method,
    url,
    body,
  );
}

async function shoot(page, route, file, { viewport = DESKTOP, fullPage = false } = {}) {
  await page.setViewport(viewport);
  await page.goto(`${APP_URL}${route}`, { waitUntil: 'networkidle0' });
  await page.evaluate(() => document.fonts.ready);
  await new Promise((resolve) => setTimeout(resolve, 600)); // let sprites load and settle on a frame
  const target = path.join(OUT_DIR, file);
  await page.screenshot({ path: target, fullPage });
  console.log(`saved ${path.relative(ROOT, target)}`);
}

async function main() {
  await mkdir(OUT_DIR, { recursive: true });
  const browser = await puppeteer.launch({ executablePath: findBrowser(), headless: true });
  try {
    const page = await browser.newPage();
    await page.emulateMediaFeatures([{ name: 'prefers-reduced-motion', value: 'no-preference' }]);

    await shoot(page, '/', 'landing.png');
    await shoot(page, '/leaderboard', 'leaderboard.png');

    const email = `demo-${Date.now()}@devpet.test`;
    const password = randomBytes(18).toString('base64url');
    const timezone = await page.evaluate(() => Intl.DateTimeFormat().resolvedOptions().timeZone);
    const signup = await api(page, 'POST', '/api/auth/register', { email, password, timezone });
    if (signup.status !== 201) {
      throw new Error(`Sign-up failed (${signup.status}): ${JSON.stringify(signup.body?.error ?? signup.body)}`);
    }

    await shoot(page, '/adopt', 'adopt.png');
    await api(page, 'POST', '/api/pets', { name: 'Biscuit', species: 'dog' });

    await shoot(page, '/feed', 'feed.png');
    const today = await api(page, 'GET', '/api/problems/today');
    await api(page, 'POST', '/api/problems/today/answer', { problemId: today.body.problem.id, answerIndex: 0 });
    await api(page, 'POST', '/api/problems/today/leetcode');

    // ?night=0 keeps the pet awake whatever time the script runs (dev builds only).
    await shoot(page, '/pet?night=0', 'pet.png', { fullPage: true });
    await shoot(page, '/card', 'card.png', { fullPage: true });
    await shoot(page, '/live', 'live.png');
    await shoot(page, '/pet?night=0', 'mobile.png', { viewport: PHONE });
  } finally {
    await browser.close();
  }
}

main().catch((err) => {
  console.error(err.message);
  process.exitCode = 1;
});
