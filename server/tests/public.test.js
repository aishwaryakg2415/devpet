import request from 'supertest';
import { describe, expect, it } from 'vitest';
import { createApp } from '../src/app.js';
import { Pet } from '../src/models/Pet.js';
import { User } from '../src/models/User.js';
import { GRAVEYARD_PAGE_SIZE } from '../src/services/publicService.js';
import { dayKey } from '../src/utils/day.js';

const app = createApp();
const DAY = 24 * 60 * 60 * 1000;

const makeUser = (email, fields = {}) => User.create({ email, passwordHash: 'x', ...fields });

describe('public graveyard', () => {
  it('lists dead pets only, newest first, without logging in or leaking emails', async () => {
    const gh = await makeUser('octo-owner@example.com', { githubId: '1', githubUsername: 'octo' });
    const anon = await makeUser('secret-owner@example.com');
    const born = new Date(Date.now() - 10 * DAY);
    await Pet.create({ owner: gh._id, name: 'Older', species: 'dog', isAlive: false, diedAt: new Date(Date.now() - 2 * DAY), createdAt: born });
    await Pet.create({ owner: anon._id, name: 'Newer', species: 'cat', isAlive: false, diedAt: new Date(Date.now() - DAY), createdAt: born });
    await Pet.create({ owner: anon._id, name: 'Alive', species: 'owl' });

    const res = await request(app).get('/api/graveyard');
    expect(res.status).toBe(200);
    expect(res.body).toMatchObject({ page: 1, pages: 1, total: 2 });
    expect(res.body.pets.map((p) => p.name)).toEqual(['Newer', 'Older']);
    expect(res.body.pets[1]).toMatchObject({ owner: '@octo', species: 'dog', daysLived: 8 });
    expect(res.body.pets[0].owner).toMatch(/^coder-[0-9a-f]{4}$/);
    expect(JSON.stringify(res.body)).not.toMatch(/@example\.com/);
  });

  it('paginates and validates the page number', async () => {
    const owner = await makeUser('many@example.com');
    await Pet.insertMany(
      Array.from({ length: GRAVEYARD_PAGE_SIZE + 3 }, (_, i) => ({
        owner: owner._id,
        name: `Pet ${i}`,
        species: 'dog',
        isAlive: false,
        diedAt: new Date(Date.now() - i * 1000),
      })),
    );

    const page2 = await request(app).get('/api/graveyard?page=2');
    expect(page2.body).toMatchObject({ page: 2, pages: 2 });
    expect(page2.body.pets).toHaveLength(3);
    expect((await request(app).get('/api/graveyard?page=0')).status).toBe(400);
    expect((await request(app).get('/api/graveyard?page=abc')).status).toBe(400);
  });
});

describe('public leaderboard', () => {
  it('ranks by longest streak and shows live current streaks and pets, without emails', async () => {
    const today = dayKey(new Date(), 'UTC');
    const champ = await makeUser('champ@example.com', { githubId: '7', githubUsername: 'champ', longestStreak: 30, currentStreak: 12, lastActiveDay: today });
    await makeUser('lapsed@example.com', { longestStreak: 9, currentStreak: 9, lastActiveDay: '2020-01-01' });
    await makeUser('newbie@example.com'); // no streak yet: not listed
    await Pet.create({ owner: champ._id, name: 'Rex', species: 'dog', stage: 'teen' });

    const res = await request(app).get('/api/leaderboard');
    expect(res.status).toBe(200);
    expect(res.body.leaders).toHaveLength(2);
    expect(res.body.leaders[0]).toEqual({
      rank: 1,
      name: '@champ',
      longestStreak: 30,
      currentStreak: 12,
      pet: { name: 'Rex', species: 'dog', stage: 'teen', form: null },
    });
    expect(res.body.leaders[1]).toMatchObject({ rank: 2, longestStreak: 9, currentStreak: 0, pet: null });
    expect(JSON.stringify(res.body)).not.toMatch(/@example\.com/);
  });
});
