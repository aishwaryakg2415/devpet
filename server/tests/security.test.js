/**
 * Attack suite: each test tries one of the common attacks on vibe-coded apps
 * (/admin, IDOR, editing prices, negative quantities, replaying one-time
 * rewards, self-promotion at sign-up, guessing logins, script injection,
 * oversized uploads, query injection...) and checks DevPet refuses it.
 * The README's "Security" section maps every item to the code that stops it.
 */
import express from 'express';
import request from 'supertest';
import { beforeEach, describe, expect, it } from 'vitest';
import { createApp } from '../src/app.js';
import { EVOLUTION_XP, FEEDING } from '../src/config/petConfig.js';
import { errorHandler } from '../src/middleware/errorHandler.js';
import { createLoginAccountLimiter } from '../src/middleware/rateLimit.js';
import { Pet } from '../src/models/Pet.js';
import { Problem } from '../src/models/Problem.js';
import { User } from '../src/models/User.js';
import { seedProblems } from '../src/services/problemService.js';

const app = createApp();

async function signUp(name, extra = {}) {
  const agent = request.agent(app);
  const res = await agent
    .post('/api/auth/register')
    .send({ email: `${name}@example.com`, password: 'password123', timezone: 'UTC', ...extra });
  return { agent, res };
}

async function todaysCorrectAnswer(agent) {
  const { body } = await agent.get('/api/problems/today');
  const { correctIndex } = await Problem.findById(body.problem.id);
  return { problemId: body.problem.id, correctIndex };
}

beforeEach(async () => {
  await seedProblems();
});

describe('1. "Type /admin": there are no hidden admin routes', () => {
  it('has no admin API', async () => {
    for (const path of ['/api/admin', '/api/admin/users', '/api/users', '/api/debug']) {
      expect((await request(app).get(path)).status).toBe(404);
    }
  });
});

describe('2. "Change the ID in the URL": no reading or changing other people\'s data', () => {
  it('only ever returns your own pet, whatever you ask for', async () => {
    const { agent: alice } = await signUp('alice');
    const { agent: bob } = await signUp('bob');
    await alice.post('/api/pets').send({ name: 'AlicePet', species: 'cat' });

    expect((await bob.get('/api/pets/me')).body.pet).toBeNull();
    const alicePetId = (await alice.get('/api/pets/me')).body.pet.id;
    expect((await bob.get(`/api/pets/${alicePetId}`)).status).toBe(404); // no by-id route exists
  });

  it("won't let you remove keepers from someone else's pet by guessing their id", async () => {
    const { agent: owner } = await signUp('owner');
    const { agent: friend } = await signUp('friend');
    const { agent: attacker } = await signUp('attacker');
    await owner.post('/api/pets').send({ name: 'Shared', species: 'dog' });
    await attacker.post('/api/pets').send({ name: 'Mine', species: 'owl' });
    const { code } = (await owner.post('/api/pets/me/invite')).body;
    await friend.post('/api/pets/join').send({ code });
    const friendId = (await User.findOne({ email: 'friend@example.com' })).id;

    // The attacker's request only ever applies to the attacker's own pet.
    expect((await attacker.delete(`/api/pets/me/keepers/${friendId}`)).status).toBe(404);
    expect((await owner.get('/api/pets/me')).body.pet.sharing.members).toHaveLength(2);
  });
});

describe('3. "API key in the browser": secrets never leave the server', () => {
  it('never returns password hashes or GitHub tokens', async () => {
    const { agent } = await signUp('secretive');
    await User.updateOne({ email: 'secretive@example.com' }, { githubToken: 'encrypted-token-value' });
    await agent.post('/api/pets').send({ name: 'Rex', species: 'dog' });

    const bodies = await Promise.all(['/api/auth/me', '/api/pets/me', '/api/github/status'].map((p) => agent.get(p)));
    for (const { body } of bodies) {
      const json = JSON.stringify(body);
      expect(json).not.toMatch(/passwordHash|githubToken|encrypted-token-value|\$2[aby]\$/);
    }
  });
});

describe('4. "Edit the price": rewards are decided by the server, not the request', () => {
  it('ignores stats, stage and XP sent when adopting', async () => {
    const { agent } = await signUp('cheater');
    const res = await agent
      .post('/api/pets')
      .send({ name: 'Cheaty', species: 'cat', stage: 'adult', xp: 99999, health: 100, form: 'debugger', isAlive: true });
    expect(res.body.pet).toMatchObject({ stage: 'egg', xp: 0, form: null });
  });

  it('ignores rewards sent along with an answer', async () => {
    const { agent } = await signUp('cheater2');
    await agent.post('/api/pets').send({ name: 'Cheaty', species: 'cat' });
    const { problemId, correctIndex } = await todaysCorrectAnswer(agent);
    const res = await agent
      .post('/api/problems/today/answer')
      .send({ problemId, answerIndex: correctIndex, xp: 99999, reward: { xp: 99999 }, correct: true });
    expect(res.body.pet.xp).toBe(FEEDING.PROBLEM_CORRECT.xp);
  });

  it('feeds from GitHub only with commits fetched by the server itself', async () => {
    const { agent } = await signUp('faker');
    await agent.post('/api/pets').send({ name: 'Faky', species: 'dog' });
    const res = await agent.post('/api/github/sync').send({ commits: [{ sha: 'x', committedAt: new Date() }] });
    expect(res.status).toBe(409); // GitHub isn't even connected; request bodies are never trusted
    expect((await agent.get('/api/pets/me')).body.pet.xp).toBe(0);
  });
});

describe('5. "Order -1 items": numbers are range-checked', () => {
  it('rejects negative, fractional and out-of-range values', async () => {
    const { agent } = await signUp('negative');
    await agent.post('/api/pets').send({ name: 'Neg', species: 'dog' });
    const { problemId } = await todaysCorrectAnswer(agent);
    for (const answerIndex of [-1, 0.5, 99, '1', null]) {
      expect((await agent.post('/api/problems/today/answer').send({ problemId, answerIndex })).status).toBe(400);
    }
    expect((await request(app).get('/api/graveyard?page=-1')).status).toBe(400);
  });
});

describe('6/7. "Fake a payment" / "Redeem it 100 times": one-time rewards really are one-time', () => {
  it('pays out exactly once when the same answer is fired 10 times at once', async () => {
    const { agent } = await signUp('racer');
    await agent.post('/api/pets').send({ name: 'Speedy', species: 'dog' });
    const { problemId, correctIndex } = await todaysCorrectAnswer(agent);

    const results = await Promise.all(
      Array.from({ length: 10 }, () => agent.post('/api/problems/today/answer').send({ problemId, answerIndex: correctIndex })),
    );
    expect(results.filter((r) => r.status === 201)).toHaveLength(1);
    expect((await agent.get('/api/pets/me')).body.pet.xp).toBe(FEEDING.PROBLEM_CORRECT.xp);
  });

  it('pays the LeetCode bonus once even when claimed 10 times at once', async () => {
    const { agent } = await signUp('racer2');
    await agent.post('/api/pets').send({ name: 'Speedy', species: 'dog' });
    const { problemId, correctIndex } = await todaysCorrectAnswer(agent);
    await Problem.updateOne({ _id: problemId }, { leetcodeSlug: 'two-sum' });
    await agent.post('/api/problems/today/answer').send({ problemId, answerIndex: correctIndex });

    const claims = await Promise.all(Array.from({ length: 10 }, () => agent.post('/api/problems/today/leetcode')));
    expect(claims.filter((r) => r.status === 201)).toHaveLength(1);
    const xp = (await agent.get('/api/pets/me')).body.pet.xp;
    expect(xp).toBe(FEEDING.PROBLEM_CORRECT.xp + FEEDING.LEETCODE_BONUS.xp);
    expect(xp).toBeLessThan(EVOLUTION_XP.baby + FEEDING.LEETCODE_BONUS.xp);
  });
});

describe('8. "Admin at sign-up": you can\'t give yourself extra powers', () => {
  it('ignores roles, streaks and GitHub identity sent at sign-up', async () => {
    const { res } = await signUp('sneaky', {
      role: 'admin',
      isAdmin: true,
      currentStreak: 999,
      longestStreak: 999,
      githubId: '1',
      githubUsername: 'torvalds',
      reminders: { enabled: false },
    });
    expect(res.status).toBe(201);
    const stored = await User.findOne({ email: 'sneaky@example.com' }).lean();
    expect(stored).not.toHaveProperty('role');
    expect(stored).not.toHaveProperty('isAdmin');
    expect(stored).toMatchObject({ currentStreak: 0, longestStreak: 0 });
    expect(stored.githubUsername).toBeUndefined();
  });
});

describe('9. "Guess your login code": guessing is rate-limited per account', () => {
  it('locks an account after 10 failed logins, from any IP, while right passwords still pass first', async () => {
    // The shared limiters are switched off in tests, so exercise this one on a tiny app.
    const mini = express();
    mini.set('trust proxy', true); // let the test pretend to come from many IPs
    mini.use(express.json());
    mini.post('/login', createLoginAccountLimiter({ skip: () => false }), (req, res) =>
      res.status(req.body.password === 'right' ? 200 : 401).end(),
    );
    mini.use(errorHandler);

    const attempt = (i, password) =>
      request(mini).post('/login').set('X-Forwarded-For', `10.0.0.${i}`).send({ email: 'victim@example.com', password });

    expect((await attempt(0, 'right')).status).toBe(200); // successes don't count
    for (let i = 1; i <= 10; i += 1) expect((await attempt(i, 'guess')).status).toBe(401);
    expect((await attempt(11, 'guess')).status).toBe(429);
    expect((await attempt(12, 'right')).status).toBe(429); // locked out for the window, even with the right password
    const other = await request(mini).post('/login').send({ email: 'someone-else@example.com', password: 'guess' });
    expect(other.status).toBe(401); // other accounts unaffected
  });
});

describe('11. "Put a script in it": stored text stays text', () => {
  it('stores names as plain data (React and the email template escape them)', async () => {
    const { agent } = await signUp('xss');
    const res = await agent.post('/api/pets').send({ name: '<img src=x>', species: 'cat' });
    expect(res.status).toBe(201);
    expect(res.headers['content-type']).toMatch(/application\/json/);
    expect(res.body.pet.name).toBe('<img src=x>');
  });

  it('sends security headers on every API response', async () => {
    const res = await request(app).get('/api/health');
    expect(res.headers['content-security-policy']).toContain("default-src 'self'");
    expect(res.headers['x-content-type-options']).toBe('nosniff');
    expect(res.headers['x-frame-options']).toBe('SAMEORIGIN');
  });
});

describe('12. "Upload something": oversized bodies are refused', () => {
  it('rejects request bodies over 10kb with 413', async () => {
    const { agent } = await signUp('uploader');
    const res = await agent.post('/api/pets').send({ name: 'A', species: 'cat', junk: 'x'.repeat(20_000) });
    expect(res.status).toBe(413);
  });
});

describe('14. "Type a query": no database query injection', () => {
  it('rejects MongoDB operators where strings are expected', async () => {
    await signUp('target');
    const login = await request(app)
      .post('/api/auth/login')
      .send({ email: { $ne: null }, password: { $ne: null } });
    expect(login.status).toBe(400);

    const { agent } = await signUp('injector');
    expect((await agent.post('/api/pets/join').send({ code: { $gt: '' } })).status).toBe(400);
    // Express 5's simple query parser keeps `page[$gt]` as a literal key, so the operator is just ignored.
    const graves = await request(app).get('/api/graveyard?page[$gt]=1');
    expect(graves.status).toBe(200);
    expect(graves.body.page).toBe(1);
    expect((await request(app).get('/api/reminders/unsubscribe?token[$ne]=x')).headers.location).toMatch(/error=invalid/);
  });

  it('treats "/" and "$" in pet names as plain text', async () => {
    const { agent } = await signUp('dollar');
    const res = await agent.post('/api/pets').send({ name: '{"$gt":""}', species: 'owl' });
    expect(res.status).toBe(201);
    expect(await Pet.countDocuments({ name: '{"$gt":""}' })).toBe(1);
  });
});
