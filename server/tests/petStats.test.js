import { describe, expect, it } from 'vitest';
import { CONDITION, DECAY } from '../src/config/petConfig.js';
import { computeStats, conditionOf } from '../src/services/petStats.js';

const HOUR = 60 * 60 * 1000;
const fedAt = new Date('2026-01-01T00:00:00Z');
const after = (hours) => new Date(fedAt.getTime() + hours * HOUR);
const pet = (overrides = {}) => ({
  hunger: 100,
  mood: 100,
  health: 100,
  lastFedAt: fedAt,
  isAlive: true,
  diedAt: null,
  ...overrides,
});

describe('computeStats', () => {
  it('returns the stored snapshot when no time has passed', () => {
    const stats = computeStats(pet({ hunger: 80, mood: 70 }), fedAt);
    expect(stats).toMatchObject({ hunger: 80, mood: 70, health: 100, isAlive: true, isStarving: false });
  });

  it('decays hunger and mood linearly with time since feeding', () => {
    const stats = computeStats(pet(), after(12));
    expect(stats.hunger).toBeCloseTo(100 - 12 * DECAY.HUNGER_PER_HOUR, 1);
    expect(stats.mood).toBeCloseTo(100 - 12 * DECAY.MOOD_PER_HOUR, 1);
    expect(stats.health).toBe(100);
  });

  it('never lets stats go below 0', () => {
    const stats = computeStats(pet({ hunger: 10, mood: 5 }), after(500));
    expect(stats.hunger).toBe(0);
    expect(stats.mood).toBe(0);
  });

  it('keeps health full until hunger runs out, then drains it', () => {
    const hoursToStarve = 100 / DECAY.HUNGER_PER_HOUR; // 48h with default config
    expect(computeStats(pet(), after(hoursToStarve)).health).toBe(100);

    const stats = computeStats(pet(), after(hoursToStarve + 10));
    expect(stats.isStarving).toBe(true);
    expect(stats.health).toBeCloseTo(100 - 10 * DECAY.HEALTH_PER_STARVING_HOUR, 1);
  });

  it('reports death and the exact moment it happened once health hits 0', () => {
    const hoursToDeath = 100 / DECAY.HUNGER_PER_HOUR + 100 / DECAY.HEALTH_PER_STARVING_HOUR;
    const stats = computeStats(pet(), after(hoursToDeath + 1));
    expect(stats.isAlive).toBe(false);
    expect(stats.health).toBe(0);
    expect(stats.diedAt.getTime()).toBeCloseTo(after(hoursToDeath).getTime(), -3);
  });

  it('returns zeroed stats for a pet already marked dead', () => {
    const diedAt = after(5);
    const stats = computeStats(pet({ isAlive: false, diedAt }), after(10));
    expect(stats).toMatchObject({ hunger: 0, mood: 0, health: 0, isAlive: false, diedAt });
  });

  it('treats a lastFedAt in the future as "just fed"', () => {
    expect(computeStats(pet(), after(-3)).hunger).toBe(100);
  });
});

describe('conditionOf', () => {
  const alive = { isAlive: true };

  it('ranks dead > starving > hungry > sad > happy > content', () => {
    expect(conditionOf({ ...alive, isAlive: false, hunger: 90, mood: 90 })).toBe('dead');
    expect(conditionOf({ ...alive, hunger: 0, mood: 90 })).toBe('starving');
    expect(conditionOf({ ...alive, hunger: CONDITION.HUNGRY_BELOW - 1, mood: 10 })).toBe('hungry');
    expect(conditionOf({ ...alive, hunger: 60, mood: CONDITION.SAD_MOOD_BELOW - 1 })).toBe('sad');
    expect(conditionOf({ ...alive, hunger: CONDITION.HAPPY_AT_LEAST, mood: CONDITION.HAPPY_AT_LEAST })).toBe('happy');
    expect(conditionOf({ ...alive, hunger: 50, mood: 90 })).toBe('content');
  });
});

describe('computeStats countdowns', () => {
  it('counts down to hungry, starving and death from the current values', () => {
    const stats = computeStats(pet({ hunger: 80, health: 100 }), fedAt);
    expect(stats.hoursUntilHungry).toBeCloseTo((80 - CONDITION.HUNGRY_BELOW) / DECAY.HUNGER_PER_HOUR, 1);
    expect(stats.hoursUntilStarving).toBeCloseTo(80 / DECAY.HUNGER_PER_HOUR, 1);
    expect(stats.hoursUntilDeath).toBeCloseTo(80 / DECAY.HUNGER_PER_HOUR + 100 / DECAY.HEALTH_PER_STARVING_HOUR, 1);
    expect(stats.condition).toBe('happy');
  });

  it('stays consistent as time passes', () => {
    const start = computeStats(pet(), fedAt);
    const later = computeStats(pet(), after(10));
    expect(later.hoursUntilStarving).toBeCloseTo(start.hoursUntilStarving - 10, 1);
    expect(later.hoursUntilDeath).toBeCloseTo(start.hoursUntilDeath - 10, 1);
  });

  it('hits zero for milestones already passed', () => {
    const stats = computeStats(pet(), after(100 / DECAY.HUNGER_PER_HOUR + 5));
    expect(stats).toMatchObject({ condition: 'starving', hoursUntilHungry: 0, hoursUntilStarving: 0 });
    expect(stats.hoursUntilDeath).toBeGreaterThan(0);
  });

  it('is null for a dead pet', () => {
    expect(computeStats(pet({ isAlive: false }), after(1))).toMatchObject({
      condition: 'dead',
      hoursUntilHungry: null,
      hoursUntilStarving: null,
      hoursUntilDeath: null,
    });
  });
});
