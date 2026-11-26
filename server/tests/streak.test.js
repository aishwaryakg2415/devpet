import { describe, expect, it } from 'vitest';
import { effectiveStreak, streakAfterActivity } from '../src/services/streakService.js';
import { dayKey, isValidTimeZone, previousDayKey } from '../src/utils/day.js';

describe('day keys', () => {
  it('formats the calendar day in the given timezone', () => {
    const instant = new Date('2026-03-01T20:00:00Z');
    expect(dayKey(instant, 'UTC')).toBe('2026-03-01');
    // 20:00 UTC is 01:30 the next morning in India.
    expect(dayKey(instant, 'Asia/Kolkata')).toBe('2026-03-02');
    expect(dayKey(instant, 'America/Los_Angeles')).toBe('2026-03-01');
  });

  it('steps back across month and year boundaries', () => {
    expect(previousDayKey('2026-03-01')).toBe('2026-02-28');
    expect(previousDayKey('2028-03-01')).toBe('2028-02-29');
    expect(previousDayKey('2026-01-01')).toBe('2025-12-31');
  });

  it('validates IANA timezone names', () => {
    expect(isValidTimeZone('Asia/Kolkata')).toBe(true);
    expect(isValidTimeZone('Mars/Olympus_Mons')).toBe(false);
  });
});

describe('streakAfterActivity', () => {
  it('starts a streak on the first day', () => {
    expect(streakAfterActivity({}, '2026-05-10')).toEqual({
      currentStreak: 1,
      longestStreak: 1,
      lastActiveDay: '2026-05-10',
    });
  });

  it('extends on consecutive days and tracks the longest', () => {
    const user = { currentStreak: 4, longestStreak: 4, lastActiveDay: '2026-05-09' };
    expect(streakAfterActivity(user, '2026-05-10')).toMatchObject({ currentStreak: 5, longestStreak: 5 });
  });

  it('does not double-count the same day', () => {
    const user = { currentStreak: 2, longestStreak: 7, lastActiveDay: '2026-05-10' };
    expect(streakAfterActivity(user, '2026-05-10')).toEqual(user);
  });

  it('restarts at 1 after a gap but keeps the record', () => {
    const user = { currentStreak: 6, longestStreak: 9, lastActiveDay: '2026-05-01' };
    expect(streakAfterActivity(user, '2026-05-10')).toEqual({
      currentStreak: 1,
      longestStreak: 9,
      lastActiveDay: '2026-05-10',
    });
  });
});

describe('effectiveStreak', () => {
  const now = new Date('2026-05-10T12:00:00Z');

  it('counts while the user was active today or yesterday', () => {
    expect(effectiveStreak({ currentStreak: 3, lastActiveDay: '2026-05-10' }, now)).toBe(3);
    expect(effectiveStreak({ currentStreak: 3, lastActiveDay: '2026-05-09' }, now)).toBe(3);
  });

  it('reads 0 once a whole day was missed', () => {
    expect(effectiveStreak({ currentStreak: 3, lastActiveDay: '2026-05-08' }, now)).toBe(0);
    expect(effectiveStreak({ currentStreak: 0, lastActiveDay: null }, now)).toBe(0);
  });

  it("uses the user's timezone to decide what today is", () => {
    // 20:00 UTC on the 10th is already the 11th in India, so the 9th is now two days back.
    const evening = new Date('2026-05-10T20:00:00Z');
    expect(effectiveStreak({ currentStreak: 3, lastActiveDay: '2026-05-09', timezone: 'UTC' }, evening)).toBe(3);
    expect(effectiveStreak({ currentStreak: 3, lastActiveDay: '2026-05-09', timezone: 'Asia/Kolkata' }, evening)).toBe(0);
  });
});
