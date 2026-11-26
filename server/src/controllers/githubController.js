import { randomBytes, timingSafeEqual } from 'node:crypto';
import { env } from '../config/env.js';
import { authorizeUrl } from '../services/githubClient.js';
import { githubStatus, linkGithub, syncCommits, unlinkGithub } from '../services/githubService.js';
import { serializePet } from '../services/petStats.js';
import { AppError } from '../utils/AppError.js';

const STATE_COOKIE = 'devpet_gh_state';
const stateCookieOptions = {
  httpOnly: true,
  secure: env.isProd,
  sameSite: 'lax', // sent on GitHub's top-level redirect back to the callback
  path: '/api/github',
};

/** Sends the browser back to the pet screen with a short outcome code the UI explains. */
const backToApp = (res, outcome) => res.redirect(`${env.CLIENT_ORIGIN}/pet?github=${outcome}`);

function statesMatch(expected, actual) {
  if (!expected || !actual || expected.length !== actual.length) return false;
  return timingSafeEqual(Buffer.from(expected), Buffer.from(actual));
}

/** GET /api/github/status */
export async function status(req, res) {
  res.json(await githubStatus(req.user));
}

/** GET /api/github/connect — starts OAuth. A random `state` guards against CSRF. */
export function connect(req, res) {
  if (!env.GITHUB.configured) return backToApp(res, 'not_configured');

  const state = randomBytes(16).toString('hex');
  res.cookie(STATE_COOKIE, state, { ...stateCookieOptions, maxAge: 10 * 60 * 1000 });
  res.redirect(authorizeUrl(state));
}

/** GET /api/github/callback — GitHub sends the user back here with `code` and `state`. */
export async function callback(req, res) {
  const expected = req.cookies?.[STATE_COOKIE];
  res.clearCookie(STATE_COOKIE, stateCookieOptions);

  if (req.query.error) return backToApp(res, 'denied'); // user clicked "Cancel" on GitHub
  if (!statesMatch(expected, req.query.state) || typeof req.query.code !== 'string') {
    return backToApp(res, 'expired');
  }

  try {
    await linkGithub(req.user, req.query.code);
    return backToApp(res, 'linked');
  } catch (err) {
    if (!(err instanceof AppError)) throw err;
    return backToApp(res, err.statusCode === 409 ? 'taken' : err.statusCode === 400 ? 'expired' : 'failed');
  }
}

/** POST /api/github/sync — checks today's commits and feeds the pet. */
export async function sync(req, res) {
  const { pet, ...rest } = await syncCommits(req.user);
  res.json({ ...rest, pet: serializePet(pet) });
}

/** DELETE /api/github/link */
export async function unlink(req, res) {
  await unlinkGithub(req.user);
  res.status(204).end();
}
