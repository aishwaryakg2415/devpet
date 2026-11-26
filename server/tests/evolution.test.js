import request from 'supertest';
import { beforeEach, describe, expect, it } from 'vitest';
import { createApp } from '../src/app.js';
import { EVOLUTION_XP, FEEDING, FORM_RULES } from '../src/config/petConfig.js';
import { Feeding } from '../src/models/Feeding.js';
import { Pet } from '../src/models/Pet.js';
import { Problem } from '../src/models/Problem.js';
import { User } from '../src/models/User.js';
import { formFromHabits, nextStage, stageForXp } from '../src/services/evolutionService.js';
import { seedProblems } from '../src/services/problemService.js';

const commit = (message, iso) => ({ message, committedAt: new Date(iso) });
const many = (n, make) => Array.from({ length: n }, (_, i) => make(i));

describe('stages', () => {
  it('maps total XP to the highest stage reached', () => {
    expect(stageForXp(0)).toBe('egg');
    expect(stageForXp(EVOLUTION_XP.baby - 1)).toBe('egg');
    expect(stageForXp(EVOLUTION_XP.baby)).toBe('baby');
    expect(stageForXp(EVOLUTION_XP.teen)).toBe('teen');
    expect(stageForXp(EVOLUTION_XP.adult + 10_000)).toBe('adult');
  });

  it('knows what comes next', () => {
    expect(nextStage('egg')).toEqual({ stage: 'baby', xp: EVOLUTION_XP.baby });
    expect(nextStage('adult')).toBeNull();
  });
});

describe('formFromHabits', () => {
  const daytime = (i) => `2026-05-${String(i + 1).padStart(2, '0')}T12:00:00Z`;
  const night = (i) => `2026-05-${String(i + 1).padStart(2, '0')}T23:30:00Z`;

  it('Debugger: lots of fix/bug commits', () => {
    const commits = [...many(3, (i) => commit('Fix null check', daytime(i))), ...many(3, (i) => commit('Add page', daytime(i)))];
    expect(formFromHabits({ commits, correctDays: 0 })).toBe('debugger');
  });

  it('Night Owl: mostly late-night commits, judged in the user\'s timezone', () => {
    const commits = many(6, (i) => commit('Add feature', night(i)));
    expect(formFromHabits({ commits, correctDays: 0 }, 'UTC')).toBe('night-owl');
    // 23:30 UTC is 05:00 the next morning in India: no longer night.
    expect(formFromHabits({ commits, correctDays: 0 }, 'Asia/Kolkata')).toBeNull();
  });

  it('Clean Coder: many days with a correct daily answer', () => {
    expect(formFromHabits({ commits: [], correctDays: FORM_RULES.CLEAN_CODER_MIN_CORRECT_DAYS })).toBe('clean-coder');
    expect(formFromHabits({ commits: [], correctDays: FORM_RULES.CLEAN_CODER_MIN_CORRECT_DAYS - 1 })).toBeNull();
  });

  it('needs enough commits before judging commit habits', () => {
    const commits = many(FORM_RULES.MIN_COMMITS - 1, (i) => commit('fix bug', night(i)));
    expect(formFromHabits({ commits, correctDays: 0 })).toBeNull();
  });

  it('prefers Debugger, then Night Owl, then Clean Coder', () => {
    const commits = many(6, (i) => commit('fix: crash', night(i)));
    expect(formFromHabits({ commits, correctDays: 30 })).toBe('debugger');
  });

  it('does not count words that merely contain "fix"', () => {
    const commits = many(6, (i) => commit('Add prefix and suffix helpers', daytime(i)));
    expect(formFromHabits({ commits, correctDays: 0 })).toBeNull();
  });
});

describe('evolution while feeding', () => {
  const app = createApp();
  const EMAIL = 'grower@example.com';
  let agent;

  beforeEach(async () => {
    await seedProblems();
    agent = request.agent(app);
    await agent.post('/api/auth/register').send({ email: EMAIL, password: 'password123', timezone: 'UTC' });
    await agent.post('/api/pets').send({ name: 'Sprout', species: 'owl' });
  });

  async function answerCorrectly() {
    const { body } = await agent.get('/api/problems/today');
    const { correctIndex } = await Problem.findById(body.problem.id);
    return agent.post('/api/problems/today/answer').send({ problemId: body.problem.id, answerIndex: correctIndex });
  }

  it('stays an egg below the threshold and reports no evolution', async () => {
    const res = await answerCorrectly();
    expect(res.body.pet.stage).toBe('egg');
    expect(res.body.evolution).toBeNull();
    expect(res.body.pet.nextStage).toEqual({ stage: 'baby', xp: EVOLUTION_XP.baby });
    expect(res.body.pet.stageXp).toBe(EVOLUTION_XP.egg);
  });

  it('hatches when a meal crosses the threshold', async () => {
    await Pet.updateOne({ name: 'Sprout' }, { xp: EVOLUTION_XP.baby - 5 });
    const res = await answerCorrectly();
    expect(res.body.evolution).toEqual({ from: 'egg', to: 'baby', form: null });
    expect(res.body.pet.stage).toBe('baby');
  });

  it('picks a form from recent habits on becoming an adult', async () => {
    const user = await User.findOne({ email: EMAIL });
    const pet = await Pet.findOne({ name: 'Sprout' });
    await Pet.updateOne({ _id: pet._id }, { stage: 'teen', xp: EVOLUTION_XP.adult - FEEDING.PROBLEM_CORRECT.xp });
    // Ten earlier days with correct answers, within the habit window.
    await Feeding.insertMany(
      many(FORM_RULES.CLEAN_CODER_MIN_CORRECT_DAYS, (i) => ({
        pet: pet._id,
        user: user._id,
        source: 'problem',
        points: 20,
        dayKey: `2020-01-${String(i + 1).padStart(2, '0')}`,
        correct: true,
      })),
    );

    const res = await answerCorrectly();
    expect(res.body.evolution).toEqual({ from: 'teen', to: 'adult', form: 'clean-coder' });
    expect(res.body.pet).toMatchObject({ stage: 'adult', form: 'clean-coder', nextStage: null });
  });

  it('never evolves backwards', async () => {
    await Pet.updateOne({ name: 'Sprout' }, { stage: 'adult', xp: 0 });
    const res = await answerCorrectly();
    expect(res.body.pet.stage).toBe('adult');
    expect(res.body.evolution).toBeNull();
  });
});
