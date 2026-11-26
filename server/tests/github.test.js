import request from 'supertest';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createApp } from '../src/app.js';
import { FEEDING } from '../src/config/petConfig.js';
import { User } from '../src/models/User.js';
import { decrypt } from '../src/utils/crypto.js';

const app = createApp();
const EMAIL = 'coder@example.com';
const minutesAgo = (m) => new Date(Date.now() - m * 60 * 1000).toISOString();

/** A fake github.com + api.github.com, driven by these variables. */
let viewer;
let commits;
let searchStatus;
let seenAuthHeaders;

function fakeGitHub(url, options = {}) {
  const json = (body, status = 200) => Promise.resolve(new Response(JSON.stringify(body), { status }));
  const { hostname, pathname } = new URL(url);

  if (hostname === 'github.com' && pathname === '/login/oauth/access_token') {
    const { code } = JSON.parse(options.body);
    return json(code === 'good-code' ? { access_token: 'gho_test_token' } : { error: 'bad_verification_code' });
  }
  if (hostname === 'api.github.com') seenAuthHeaders.push(options.headers?.Authorization);
  if (hostname === 'api.github.com' && pathname === '/user') return json(viewer);
  if (hostname === 'api.github.com' && pathname === '/search/commits') {
    if (searchStatus !== 200) return json({ message: 'nope' }, searchStatus);
    return json({
      items: commits.map((c) => ({
        sha: c.sha,
        repository: { full_name: 'octo/devpet' },
        commit: { message: c.message ?? 'work', author: { date: c.date } },
      })),
    });
  }
  throw new Error(`Unexpected request to ${url}`);
}

let agent;
beforeEach(async () => {
  viewer = { id: 42, login: 'octo' };
  commits = [];
  searchStatus = 200;
  seenAuthHeaders = [];
  vi.spyOn(globalThis, 'fetch').mockImplementation(fakeGitHub);

  agent = request.agent(app);
  await agent.post('/api/auth/register').send({ email: EMAIL, password: 'password123', timezone: 'UTC' });
});

afterEach(() => {
  vi.restoreAllMocks();
});

/** Runs the OAuth round trip: /connect (sets the state cookie) then GitHub's redirect to /callback. */
async function connectGithub({ code = 'good-code', state } = {}) {
  const start = await agent.get('/api/github/connect');
  const realState = new URL(start.headers.location).searchParams.get('state');
  return agent.get('/api/github/callback').query({ code, state: state ?? realState });
}

const outcome = (res) => new URL(res.headers.location).searchParams.get('github');

describe('GitHub OAuth linking', () => {
  it('sends the user to GitHub with a CSRF state and our client id, asking for no scopes', async () => {
    const res = await agent.get('/api/github/connect');
    expect(res.status).toBe(302);
    const url = new URL(res.headers.location);
    expect(url.origin + url.pathname).toBe('https://github.com/login/oauth/authorize');
    expect(url.searchParams.get('client_id')).toBe('test-client');
    expect(url.searchParams.get('state')).toMatch(/^[0-9a-f]{32}$/);
    expect(url.searchParams.has('scope')).toBe(false);
    expect(res.headers['set-cookie'][0]).toMatch(/devpet_gh_state=.*HttpOnly/i);
  });

  it('links the account and stores the token encrypted', async () => {
    const res = await connectGithub();
    expect(res.status).toBe(302);
    expect(outcome(res)).toBe('linked');

    const user = await User.findOne({ email: EMAIL }).select('+githubToken');
    expect(user).toMatchObject({ githubId: '42', githubUsername: 'octo' });
    expect(user.githubToken).not.toContain('gho_test_token');
    expect(decrypt(user.githubToken)).toBe('gho_test_token');

    const status = await agent.get('/api/github/status');
    expect(status.body).toMatchObject({ configured: true, linked: true, username: 'octo' });
    const me = await agent.get('/api/auth/me');
    expect(me.body.user).not.toHaveProperty('githubToken');
  });

  it('rejects a callback whose state does not match (CSRF)', async () => {
    const res = await connectGithub({ state: 'f'.repeat(32) });
    expect(outcome(res)).toBe('expired');
    expect((await User.findOne({ email: EMAIL })).githubUsername).toBeUndefined();
  });

  it('handles the user cancelling on GitHub, and expired codes', async () => {
    await agent.get('/api/github/connect');
    const cancelled = await agent.get('/api/github/callback').query({ error: 'access_denied' });
    expect(outcome(cancelled)).toBe('denied');

    expect(outcome(await connectGithub({ code: 'stale-code' }))).toBe('expired');
  });

  it('refuses a GitHub account already linked to someone else', async () => {
    await User.create({ email: 'first@example.com', passwordHash: 'x', githubId: '42', githubUsername: 'octo' });
    expect(outcome(await connectGithub())).toBe('taken');
  });

  it('unlinks', async () => {
    await connectGithub();
    expect((await agent.delete('/api/github/link')).status).toBe(204);
    const status = await agent.get('/api/github/status');
    expect(status.body).toMatchObject({ linked: false, username: null });
    const user = await User.findOne({ email: EMAIL }).select('+githubToken');
    expect(user.githubId).toBeUndefined();
    expect(user.githubToken).toBeUndefined();
  });
});

describe('GitHub commit feeding', () => {
  const sync = () => agent.post('/api/github/sync');
  const per = FEEDING.GITHUB_PER_COMMIT;
  const cap = FEEDING.GITHUB_DAILY_COMMIT_CAP;

  beforeEach(async () => {
    await agent.post('/api/pets').send({ name: 'Octocat', species: 'cat' });
  });

  it('needs GitHub to be connected', async () => {
    expect((await sync()).status).toBe(409);
  });

  it("feeds the pet for today's commits only, using the saved token", async () => {
    await connectGithub();
    commits = [
      { sha: 'a1', date: minutesAgo(1) },
      { sha: 'a2', date: minutesAgo(2) },
      { sha: 'old', date: minutesAgo(60 * 30) }, // yesterday or earlier: not counted
    ];

    const res = await sync();
    expect(res.status).toBe(200);
    expect(res.body.today).toMatchObject({ commits: 2, counted: 2, cap, newCommits: 2 });
    expect(res.body.today.reward.xp).toBe(2 * per.xp);
    expect(res.body.pet.xp).toBe(2 * per.xp);
    expect(res.body.user.currentStreak).toBe(1);
    expect(seenAuthHeaders.at(-1)).toBe('Bearer gho_test_token');
  });

  it('never pays twice for the same commit', async () => {
    await connectGithub();
    commits = [{ sha: 'a1', date: minutesAgo(1) }];
    await sync();

    const again = await sync();
    expect(again.body.today).toMatchObject({ commits: 1, newCommits: 0, reward: null });
    expect(again.body.pet.xp).toBe(per.xp);
  });

  it(`caps the reward at ${cap} commits a day but still records the rest`, async () => {
    await connectGithub();
    commits = Array.from({ length: 3 }, (_, i) => ({ sha: `c${i}`, date: minutesAgo(i + 1) }));
    await sync();

    commits = Array.from({ length: 10 }, (_, i) => ({ sha: `c${i}`, date: minutesAgo(i + 1) }));
    const res = await sync();
    expect(res.body.today).toMatchObject({ commits: 10, counted: cap, newCommits: 7 });
    expect(res.body.today.reward.xp).toBe((cap - 3) * per.xp);
    expect(res.body.pet.xp).toBe(cap * per.xp);

    commits.push({ sha: 'c10', date: minutesAgo(0.5) });
    const capped = await sync();
    expect(capped.body.today).toMatchObject({ commits: 11, newCommits: 1, reward: null });
    expect(capped.body.pet.xp).toBe(cap * per.xp);
  });

  it('explains GitHub rate limits instead of failing silently', async () => {
    await connectGithub();
    searchStatus = 403;
    const res = await sync();
    expect(res.status).toBe(503);
    expect(res.body.error.message).toMatch(/rate limit/i);
  });
});
