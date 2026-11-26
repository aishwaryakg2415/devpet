import { dayKey, previousDayKey } from '../utils/day.js';

/**
 * Streak fields after the user codes on `today` (a day key):
 * same day -> unchanged, the day after their last activity -> +1, any gap -> back to 1.
 */
export function streakAfterActivity({ currentStreak = 0, longestStreak = 0, lastActiveDay = null }, today) {
  if (lastActiveDay === today) return { currentStreak, longestStreak, lastActiveDay };

  const next = lastActiveDay === previousDayKey(today) ? currentStreak + 1 : 1;
  return { currentStreak: next, longestStreak: Math.max(longestStreak, next), lastActiveDay: today };
}

/**
 * The streak as it stands right now. A streak survives until the end of the
 * day after the last activity; after that it is broken and reads as 0, even
 * before the daily job gets round to resetting the stored value.
 */
export function effectiveStreak({ currentStreak = 0, lastActiveDay = null, timezone = 'UTC' }, now = new Date()) {
  if (!lastActiveDay) return 0;
  const today = dayKey(now, timezone);
  return lastActiveDay === today || lastActiveDay === previousDayKey(today) ? currentStreak : 0;
}
