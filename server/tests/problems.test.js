import { beforeEach, describe, expect, it } from 'vitest';
import { PROBLEMS } from '../src/data/problems.js';
import { Feeding } from '../src/models/Feeding.js';
import { Problem, TOPICS } from '../src/models/Problem.js';
import { User } from '../src/models/User.js';
import { dailyProblemFor, publicProblem, seedProblems } from '../src/services/problemService.js';

describe('seed data', () => {
  it('has 30+ unique questions with valid answers', () => {
    expect(PROBLEMS.length).toBeGreaterThanOrEqual(30);
    expect(new Set(PROBLEMS.map((p) => p.question + (p.code ?? ''))).size).toBe(PROBLEMS.length);
    for (const p of PROBLEMS) {
      expect(TOPICS).toContain(p.topic);
      expect(p.options.length).toBeGreaterThanOrEqual(2);
      expect(p.correctIndex).toBeLessThan(p.options.length);
      expect(new Set(p.options).size).toBe(p.options.length);
      expect(p.explanation.length).toBeGreaterThan(10);
    }
  });

  it('links most questions to a real LeetCode problem slug', () => {
    const linked = PROBLEMS.filter((p) => p.leetcodeSlug);
    expect(linked.length).toBeGreaterThanOrEqual(20);
    for (const p of linked) expect(p.leetcodeSlug).toMatch(/^[a-z0-9]+(-[a-z0-9]+)*$/);
    expect(new Set(linked.map((p) => p.leetcodeSlug)).size).toBe(linked.length);
  });
});

describe('problem service', () => {
  beforeEach(async () => {
    await seedProblems();
  });

  it('seeds idempotently', async () => {
    expect(await Problem.countDocuments()).toBe(PROBLEMS.length);
    expect(await seedProblems()).toBe(0);
    expect(await Problem.countDocuments()).toBe(PROBLEMS.length);
  });

  it('picks the same problem all day, for the same user', async () => {
    const user = await User.create({ email: 'a@example.com', passwordHash: 'x' });
    const first = await dailyProblemFor(user, '2026-05-10');
    const again = await dailyProblemFor(user, '2026-05-10');
    expect(again.id).toBe(first.id);
  });

  it('prefers problems the user has not answered yet', async () => {
    const user = await User.create({ email: 'b@example.com', passwordHash: 'x' });
    const all = await Problem.find().sort({ _id: 1 });
    const [unseen, ...seen] = all;
    await Feeding.insertMany(
      seen.map((p, i) => ({
        pet: user._id, // any id; this test only looks at problems
        user: user._id,
        source: 'problem',
        points: 5,
        dayKey: `2025-01-${String(i + 1).padStart(2, '0')}`,
        problem: p._id,
        answerIndex: 0,
        correct: false,
      })),
    );
    expect((await dailyProblemFor(user, '2026-05-10')).id).toBe(unseen.id);
  });

  it('never exposes the answer before it is given', async () => {
    const problem = await Problem.findOne();
    const shown = publicProblem(problem);
    expect(shown).not.toHaveProperty('correctIndex');
    expect(shown).not.toHaveProperty('explanation');
  });

  it('builds the LeetCode link from the slug', async () => {
    const problem = await Problem.findOne({ leetcodeSlug: 'two-sum' });
    expect(publicProblem(problem).leetcodeUrl).toBe('https://leetcode.com/problems/two-sum/');
  });
});
