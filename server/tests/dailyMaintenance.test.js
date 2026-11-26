import { describe, expect, it } from 'vitest';
import { runDailyMaintenance } from '../src/jobs/dailyMaintenance.js';
import { Pet } from '../src/models/Pet.js';
import { User } from '../src/models/User.js';

const now = new Date('2026-05-10T12:00:00Z');
const daysAgo = (d) => new Date(now.getTime() - d * 24 * 60 * 60 * 1000);

describe('runDailyMaintenance', () => {
  it('marks starved pets dead and leaves healthy ones alone', async () => {
    const owner = await User.create({ email: 'o@example.com', passwordHash: 'x' });
    const other = await User.create({ email: 'p@example.com', passwordHash: 'x' });
    const starved = await Pet.create({ owner: owner._id, name: 'Gone', species: 'dog', lastFedAt: daysAgo(30) });
    const healthy = await Pet.create({ owner: other._id, name: 'Fine', species: 'cat', lastFedAt: daysAgo(1) });

    const result = await runDailyMaintenance(now);

    expect(result.petsDied).toBe(1);
    const dead = await Pet.findById(starved._id);
    expect(dead.isAlive).toBe(false);
    expect(dead.diedAt.getTime()).toBeLessThan(now.getTime());
    expect((await Pet.findById(healthy._id)).isAlive).toBe(true);
  });

  it('resets lapsed streaks but keeps active ones and the best streak', async () => {
    const lapsed = await User.create({
      email: 'lapsed@example.com',
      passwordHash: 'x',
      currentStreak: 6,
      longestStreak: 10,
      lastActiveDay: '2026-05-01',
    });
    const active = await User.create({
      email: 'active@example.com',
      passwordHash: 'x',
      currentStreak: 3,
      longestStreak: 3,
      lastActiveDay: '2026-05-09',
    });

    const result = await runDailyMaintenance(now);

    expect(result.streaksReset).toBe(1);
    expect(await User.findById(lapsed._id)).toMatchObject({ currentStreak: 0, longestStreak: 10 });
    expect((await User.findById(active._id)).currentStreak).toBe(3);
  });
});
