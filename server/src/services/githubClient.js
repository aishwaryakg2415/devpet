import { env } from '../config/env.js';
import { AppError } from '../utils/AppError.js';

/**
 * Thin wrapper over GitHub's OAuth and REST endpoints. All network access to
 * GitHub goes through here, which is also the one place tests stub `fetch`.
 */

const API = 'https://api.github.com';
const TIMEOUT_MS = 10_000;

const apiHeaders = (token) => ({
  Accept: 'application/vnd.github+json',
  'X-GitHub-Api-Version': '2022-11-28',
  'User-Agent': 'DevPet',
  ...(token && { Authorization: `Bearer ${token}` }),
});

async function request(url, options, what) {
  let res;
  try {
    res = await fetch(url, { ...options, signal: AbortSignal.timeout(TIMEOUT_MS) });
  } catch {
    throw new AppError(502, `Couldn't reach GitHub to ${what}. Try again in a moment.`);
  }
  if (res.status === 401) throw new AppError(502, 'GitHub rejected the saved login. Please reconnect GitHub.');
  if (res.status === 403 || res.status === 429) {
    throw new AppError(503, 'GitHub rate limit reached. Try again in a few minutes.');
  }
  if (!res.ok) throw new AppError(502, `GitHub request failed (${res.status}) while trying to ${what}.`);
  return res.json();
}

/** The page on github.com where the user approves DevPet. No scopes: public data only. */
export function authorizeUrl(state) {
  const params = new URLSearchParams({
    client_id: env.GITHUB.CLIENT_ID,
    redirect_uri: env.GITHUB.CALLBACK_URL,
    state,
    allow_signup: 'true',
  });
  return `https://github.com/login/oauth/authorize?${params}`;
}

/** Exchanges the one-time OAuth code for an access token. */
export async function exchangeCode(code) {
  const body = await request(
    'https://github.com/login/oauth/access_token',
    {
      method: 'POST',
      headers: { Accept: 'application/json', 'Content-Type': 'application/json', 'User-Agent': 'DevPet' },
      body: JSON.stringify({
        client_id: env.GITHUB.CLIENT_ID,
        client_secret: env.GITHUB.CLIENT_SECRET,
        code,
        redirect_uri: env.GITHUB.CALLBACK_URL,
      }),
    },
    'finish connecting',
  );
  // GitHub reports a bad/expired code as 200 with an `error` field.
  if (!body.access_token) throw AppError.badRequest('GitHub login expired or was cancelled. Please try again.');
  return body.access_token;
}

/** The authenticated user's GitHub account: `{ id, login }`. */
export async function fetchViewer(token) {
  const { id, login } = await request(`${API}/user`, { headers: apiHeaders(token) }, 'read your GitHub profile');
  return { id: String(id), login };
}

/**
 * Commits authored by `login` since a date (YYYY-MM-DD), newest first, via the
 * commit search API. Search only covers public repositories' default branches.
 */
export async function searchCommits(login, sinceDay, token) {
  const params = new URLSearchParams({
    q: `author:${login} author-date:>=${sinceDay}`,
    sort: 'author-date',
    order: 'desc',
    per_page: '100',
  });
  const body = await request(`${API}/search/commits?${params}`, { headers: apiHeaders(token) }, 'check your commits');
  return body.items.map((item) => ({
    sha: item.sha,
    repo: item.repository?.full_name ?? 'unknown',
    message: item.commit?.message ?? '',
    committedAt: new Date(item.commit?.author?.date),
  }));
}
