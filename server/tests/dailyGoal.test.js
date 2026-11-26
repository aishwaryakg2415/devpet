import request from 'supertest';
import { beforeEach, describe, expect, it } from 'vitest';
import { createApp } from '../src/app.js';
import { DAILY_GOAL, FEEDING } from '../src/config/petConfig.js';
import { WEEKLY_THEMES, themeForDay, weekNumber } from '../src/config/weeklyThemes.js';
import { Problem, TOPICS } from '../src/models/Problem.js';
import { User } from '../src/models/User.js';
import { dailyProblemFor, seedProblems } from '../src/services/problemService.js';
import { dayKey } from '../src/utils/day.js';

const app = createApp();
let agent;

beforeEach(async () => {
  await seedProblems();
  agent = request.agent(app);
  await agent.post('/api/auth/register').send({ email: 'learner@example.com', password: 'password123', timezone: 'UTC' });
});

const today = () => agent.get('/api/problems/today');
async function answerCurrent({ correct = true } = {}) {
  const { body } = await today();
  const { correctIndex, options } = await Problem.findById(body.problem.id);
  const answerIndex = correct ? correctIndex : (correctIndex + 1) % options.length;
  return agent.post('/api/problems/today/answer').send({ problemId: body.problem.id, answerIndex });
}

describe('daily question goal', () => {
  it('defaults to one question a day', async () => {
    await agent.post('/api/pets').send({ name: 'Uno', species: 'cat' });
    expect((await today()).body).toMatchObject({ goal: DAILY_GOAL.DEFAULT, answered: 0, result: null });
    await answerCurrent();
    expect((await answerCurrent()).status).toBe(409);
  });

  it('is asked at adoption and serves that many different questions, each a full meal', async () => {
    await agent.post('/api/pets').send({ name: 'Trio', species: 'owl', dailyGoal: 3 });
    expect((await User.findOne({ email: 'learner@example.com' })).dailyGoal).toBe(3);

    const seen = new Set();
    for (let i = 1; i <= 3; i += 1) {
      const current = await today();
      expect(current.body).toMatchObject({ goal: 3, answered: i - 1, result: null });
      expect((await today()).body.problem.id).toBe(current.body.problem.id); // stable on reload
      seen.add(current.body.problem.id);

      const res = await answerCurrent();
      expect(res.status).toBe(201);
      expect(res.body).toMatchObject({ goal: 3, answered: i });
      expect(res.body.user.currentStreak).toBe(1); // the day counts once
    }
    expect(seen.size).toBe(3);

    const done = await today();
    expect(done.body).toMatchObject({ goal: 3, answered: 3, result: expect.any(Object) });
    expect((await answerCurrent()).status).toBe(409);
    expect((await agent.get('/api/pets/me')).body.pet.xp).toBe(3 * FEEDING.PROBLEM_CORRECT.xp);
  });

  it('can be changed in preferences, taking effect the same day', async () => {
    await agent.post('/api/pets').send({ name: 'Flex', species: 'dog' });
    expect((await agent.get('/api/preferences')).body).toEqual({ dailyGoal: 1 });

    await answerCurrent();
    expect((await today()).body.result).not.toBeNull(); // goal of 1 met

    const raised = await agent.patch('/api/preferences').send({ dailyGoal: 2 });
    expect(raised.body).toMatchObject({ dailyGoal: 2, user: { dailyGoal: 2 } });
    expect((await today()).body).toMatchObject({ goal: 2, answered: 1, result: null }); // a second question unlocks
    expect((await answerCurrent()).status).toBe(201);

    await agent.patch('/api/preferences').send({ dailyGoal: 1 }); // lowering below what's done just ends the day
    expect((await answerCurrent()).status).toBe(409);
  });

  it(`only accepts goals from ${DAILY_GOAL.MIN} to ${DAILY_GOAL.MAX}`, async () => {
    for (const dailyGoal of [0, 6, 2.5, '3']) {
      expect((await agent.patch('/api/preferences').send({ dailyGoal })).status).toBe(400);
    }
    expect((await agent.post('/api/pets').send({ name: 'Greedy', species: 'cat', dailyGoal: 50 })).status).toBe(400);
  });
});

describe('weekly question rotation', () => {
  it('keeps one theme for a whole Monday-to-Sunday week and changes on Monday', () => {
    expect(weekNumber('2026-05-11')).toBe(weekNumber('2026-05-17')); // Mon .. Sun
    expect(weekNumber('2026-05-18')).toBe(weekNumber('2026-05-17') + 1); // next Monday
    expect(themeForDay('2026-05-12')).toBe(themeForDay('2026-05-16'));
    expect(themeForDay('2026-05-18')).not.toBe(themeForDay('2026-05-17'));
  });

  it('covers every question topic in exactly one theme', () => {
    const themed = WEEKLY_THEMES.flatMap((t) => t.topics);
    expect(new Set(themed).size).toBe(themed.length);
    expect([...themed].sort()).toEqual([...TOPICS].sort());
  });

  it("serves questions from this week's theme first", async () => {
    await agent.post('/api/pets').send({ name: 'Themey', species: 'cat' });
    const { body } = await today();
    const theme = WEEKLY_THEMES.find((t) => t.id === body.theme.id);
    expect(theme).toBeDefined();
    expect(theme.topics).toContain(body.problem.topic);
    expect(body.theme).toEqual({ id: theme.id, label: theme.label });
  });

  it('keeps scheduled questions hidden until their release date', async () => {
    const user = await User.findOne({ email: 'learner@example.com' });
    const day = dayKey(new Date(), 'UTC');
    const next = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000);

    // Schedule everything except one question for next week: only that one can be served.
    const kept = await Problem.findOne({ topic: { $in: themeForDay(day).topics } });
    await Problem.updateMany({ _id: { $ne: kept._id } }, { availableFrom: next });
    expect((await dailyProblemFor(user, day, 0)).id).toBe(kept.id);

    // Once next week arrives, the new batch is in play.
    const later = await dailyProblemFor(user, day, 1, new Date(next.getTime() + 1000));
    expect(later).not.toBeNull();
    expect(await Problem.countDocuments({ availableFrom: { $lte: new Date(next.getTime() + 1000) } })).toBeGreaterThan(1);
  });
});
