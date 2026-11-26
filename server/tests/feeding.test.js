import request from 'supertest';
import { beforeEach, describe, expect, it } from 'vitest';
import { createApp } from '../src/app.js';
import { FEEDING } from '../src/config/petConfig.js';
import { Problem } from '../src/models/Problem.js';
import { User } from '../src/models/User.js';
import { seedProblems } from '../src/services/problemService.js';
import { dayKey, previousDayKey } from '../src/utils/day.js';

const app = createApp();
const EMAIL = 'feeder@example.com';

let agent;
beforeEach(async () => {
  await seedProblems();
  agent = request.agent(app);
  await agent.post('/api/auth/register').send({ email: EMAIL, password: 'password123', timezone: 'Asia/Kolkata' });
});

const adopt = () => agent.post('/api/pets').send({ name: 'Bitsy', species: 'cat' });

async function today() {
  const res = await agent.get('/api/problems/today');
  const answer = await Problem.findById(res.body.problem.id);
  return { body: res.body, problemId: res.body.problem.id, correctIndex: answer.correctIndex, optionCount: answer.options.length };
}

const answer = (problemId, answerIndex) => agent.post('/api/problems/today/answer').send({ problemId, answerIndex });

describe('daily problem feeding', () => {
  it('requires login', async () => {
    expect((await request(app).get('/api/problems/today')).status).toBe(401);
  });

  it("serves today's problem without the answer, and the same one on every read", async () => {
    const first = await agent.get('/api/problems/today');
    expect(first.status).toBe(200);
    expect(first.body.result).toBeNull();
    expect(first.body.dayKey).toBe(dayKey(new Date(), 'Asia/Kolkata'));
    expect(first.body.problem).toMatchObject({ id: expect.any(String), question: expect.any(String) });
    expect(first.body.problem).not.toHaveProperty('correctIndex');
    expect(first.body.problem).not.toHaveProperty('explanation');

    const second = await agent.get('/api/problems/today');
    expect(second.body.problem.id).toBe(first.body.problem.id);
  });

  it('feeds the pet fully for a correct answer and starts the streak', async () => {
    await adopt();
    const { problemId, correctIndex } = await today();

    const res = await answer(problemId, correctIndex);
    expect(res.status).toBe(201);
    expect(res.body.result).toMatchObject({
      correct: true,
      correctIndex,
      answerIndex: correctIndex,
      reward: FEEDING.PROBLEM_CORRECT,
      explanation: expect.any(String),
    });
    // Starting stats are 80/80/100; rewards are capped at 100.
    expect(res.body.pet).toMatchObject({ xp: FEEDING.PROBLEM_CORRECT.xp, hunger: 100, mood: 100, health: 100 });
    expect(res.body.user).toMatchObject({ currentStreak: 1, longestStreak: 1 });

    const after = await agent.get('/api/problems/today');
    expect(after.body.result).toMatchObject({ correct: true, correctIndex });
  });

  it('gives a smaller meal for a wrong answer, which still counts for the streak', async () => {
    await adopt();
    const { problemId, correctIndex, optionCount } = await today();

    const res = await answer(problemId, (correctIndex + 1) % optionCount);
    expect(res.status).toBe(201);
    expect(res.body.result).toMatchObject({ correct: false, correctIndex, reward: FEEDING.PROBLEM_WRONG });
    expect(res.body.pet.xp).toBe(FEEDING.PROBLEM_WRONG.xp);
    expect(res.body.user.currentStreak).toBe(1);
  });

  it('allows only one attempt per day', async () => {
    await adopt();
    const { problemId, correctIndex } = await today();
    await answer(problemId, correctIndex);

    const again = await answer(problemId, correctIndex);
    expect(again.status).toBe(409);
    expect(again.body.error.message).toMatch(/today's goal/i); // default goal is 1 question
  });

  it("rejects answers to a problem that isn't today's", async () => {
    await adopt();
    const { problemId } = await today();
    const other = await Problem.findOne({ _id: { $ne: problemId } });
    expect((await answer(other.id, 0)).status).toBe(400);
  });

  it('validates the answer body', async () => {
    await adopt();
    expect((await answer('not-an-id', 0)).status).toBe(400);
    const { problemId } = await today();
    expect((await answer(problemId, -1)).status).toBe(400);
    expect((await answer(problemId, 1.5)).status).toBe(400);
    expect((await answer(problemId, 5)).status).toBe(400); // only 4 options
  });

  it('needs a living pet to feed', async () => {
    const { problemId, correctIndex } = await today();
    expect((await answer(problemId, correctIndex)).status).toBe(409);
  });

  it('extends a streak that was active yesterday', async () => {
    await adopt();
    const yesterday = previousDayKey(dayKey(new Date(), 'Asia/Kolkata'));
    await User.updateOne({ email: EMAIL }, { currentStreak: 3, longestStreak: 3, lastActiveDay: yesterday });

    const { problemId, correctIndex } = await today();
    const res = await answer(problemId, correctIndex);
    expect(res.body.user).toMatchObject({ currentStreak: 4, longestStreak: 4 });
  });

  it('shows a lapsed streak as 0 but keeps the best streak', async () => {
    await User.updateOne({ email: EMAIL }, { currentStreak: 5, longestStreak: 8, lastActiveDay: '2020-01-01' });
    const me = await agent.get('/api/auth/me');
    expect(me.body.user).toMatchObject({ currentStreak: 0, longestStreak: 8 });
  });
});

describe('LeetCode bonus (honour system)', () => {
  const claim = () => agent.post('/api/problems/today/leetcode');

  it('requires answering the daily question first', async () => {
    await adopt();
    const res = await claim();
    expect(res.status).toBe(409);
    expect(res.body.error.message).toMatch(/answer today's question first/i);
  });

  it('adds a small extra meal once per day after answering', async () => {
    await adopt();
    // Make sure today's problem has a LeetCode link for this test.
    const { problemId, correctIndex } = await today();
    await Problem.updateOne({ _id: problemId }, { leetcodeSlug: 'two-sum' });

    // The bonus belongs to a question you've answered, so it only appears afterwards.
    const before = await agent.get('/api/problems/today');
    expect(before.body.leetcode).toBeNull();

    const answered = await answer(problemId, correctIndex);
    expect(answered.body.leetcode).toEqual({ claimed: false, reward: FEEDING.LEETCODE_BONUS });
    const res = await claim();
    expect(res.status).toBe(201);
    expect(res.body.leetcode.claimed).toBe(true);
    expect(res.body.pet.xp).toBe(FEEDING.PROBLEM_CORRECT.xp + FEEDING.LEETCODE_BONUS.xp);
    expect(res.body.user.currentStreak).toBe(1); // same day, not double-counted

    expect((await claim()).status).toBe(409);
    expect((await agent.get('/api/problems/today')).body.leetcode.claimed).toBe(true);
  });

  it('is not offered for questions without a LeetCode link', async () => {
    await adopt();
    const { problemId, correctIndex } = await today();
    await Problem.updateOne({ _id: problemId }, { leetcodeSlug: null });

    expect((await agent.get('/api/problems/today')).body.leetcode).toBeNull();
    await answer(problemId, correctIndex);
    expect((await claim()).status).toBe(400);
  });
});

describe('timezone', () => {
  it('is stored at registration and rejected when unknown', async () => {
    const me = await agent.get('/api/auth/me');
    expect(me.body.user.timezone).toBe('Asia/Kolkata');

    const bad = await request(app)
      .post('/api/auth/register')
      .send({ email: 'tz@example.com', password: 'password123', timezone: 'Mars/Base' });
    expect(bad.status).toBe(400);
  });

  it('follows the user when they log in from somewhere new', async () => {
    await request(app).post('/api/auth/login').send({ email: EMAIL, password: 'password123', timezone: 'Europe/Paris' });
    expect((await User.findOne({ email: EMAIL })).timezone).toBe('Europe/Paris');
  });
});
