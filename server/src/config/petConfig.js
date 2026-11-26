/**
 * Every tunable number for pet behaviour lives here, so balancing the game
 * never means hunting through controllers.
 *
 * Stats are NOT ticked by a timer. The pet document stores a snapshot of its
 * stats taken at `lastFedAt`; the current values are derived on every read
 * (see services/petStats.js).
 */

const HOURS_PER_DAY = 24;

export const DECAY = Object.freeze({
  // A full belly (100) empties in 2 days.
  HUNGER_PER_HOUR: 100 / (2 * HOURS_PER_DAY),
  // Mood fades more slowly: 100 -> 0 over 3 days without attention.
  MOOD_PER_HOUR: 100 / (3 * HOURS_PER_DAY),
  // Health only drops once hunger is 0; full health lasts 3 more days.
  HEALTH_PER_STARVING_HOUR: 100 / (3 * HOURS_PER_DAY),
});

export const STAT_MAX = 100;

/**
 * Thresholds for the pet's overall condition, checked in this order:
 * dead > starving (hunger 0) > hungry > sad > happy > content.
 */
export const CONDITION = Object.freeze({
  HUNGRY_BELOW: 30,
  SAD_MOOD_BELOW: 30,
  HAPPY_AT_LEAST: 70, // both hunger and mood
});

export const CONDITIONS = Object.freeze(['dead', 'starving', 'hungry', 'sad', 'happy', 'content']);

export const STARTING_STATS = Object.freeze({
  hunger: 80,
  mood: 80,
  health: 100,
});

/**
 * What one meal adds. Stats are capped at STAT_MAX. A wrong answer still
 * counts as showing up (half-ish rewards, and it keeps the streak alive).
 */
export const FEEDING = Object.freeze({
  PROBLEM_CORRECT: Object.freeze({ xp: 20, hunger: 40, mood: 25, health: 10 }),
  PROBLEM_WRONG: Object.freeze({ xp: 5, hunger: 20, mood: 10, health: 5 }),
  // "I solved it on LeetCode too": honour system (unverifiable), so kept small.
  LEETCODE_BONUS: Object.freeze({ xp: 10, hunger: 15, mood: 15, health: 5 }),
  // Each of today's commits, up to GITHUB_DAILY_COMMIT_CAP, so commit spam can't farm XP.
  GITHUB_PER_COMMIT: Object.freeze({ xp: 5, hunger: 10, mood: 8, health: 3 }),
  GITHUB_DAILY_COMMIT_CAP: 4,
});

export const SPECIES = Object.freeze(['dog', 'cat', 'owl']);

export const STAGES = Object.freeze(['egg', 'baby', 'teen', 'adult']);

/**
 * Total XP needed to reach each stage. A full daily meal is 20-45 XP, so a
 * pet hatches on day 1-2, is a teen after about a week and an adult after
 * about three. Pets never evolve backwards.
 */
export const EVOLUTION_XP = Object.freeze({ egg: 0, baby: 30, teen: 150, adult: 400 });

/**
 * Special adult forms, decided once when a pet becomes an adult, from the
 * owner's habits over the last WINDOW_DAYS. Checked in this order; the first
 * match wins, and a pet that matches none stays a plain adult.
 */
export const FORM_RULES = Object.freeze({
  WINDOW_DAYS: 30,
  MIN_COMMITS: 5, // commit-based forms need at least this many commits to judge
  DEBUGGER_MIN_SHARE: 0.4, // of commit messages mentioning fix/bug/debug/...
  NIGHT_OWL_MIN_SHARE: 0.5, // of commits made at night (user's local time)
  NIGHT_START_HOUR: 22,
  NIGHT_END_HOUR: 5, // exclusive: 22:00-04:59
  CLEAN_CODER_MIN_CORRECT_DAYS: 10, // days with a correct daily answer
});

export const FORMS = Object.freeze(['debugger', 'night-owl', 'clean-coder']);

export const PET_NAME = Object.freeze({ MIN: 1, MAX: 20 });

/**
 * "Your pet is hungry" emails: at most one per person per day, only while the
 * pet is in one of CONDITIONS, and only in the person's local daytime.
 */
export const REMINDERS = Object.freeze({
  CONDITIONS: Object.freeze(['hungry', 'starving']),
  SEND_FROM_HOUR: 9,
  SEND_UNTIL_HOUR: 22, // exclusive: 09:00-21:59 local time
});

/**
 * How many daily DSA questions a user wants to answer (their choice, asked at
 * adoption and changeable in Settings). Each one is a full meal; capped so the
 * quiz can't be farmed for XP.
 */
export const DAILY_GOAL = Object.freeze({ MIN: 1, MAX: 5, DEFAULT: 1 });

/** Shared pets: an owner can invite up to MAX_KEEPERS friends with a short-lived code. */
export const SHARING = Object.freeze({
  MAX_KEEPERS: 3,
  INVITE_TTL_HOURS: 48,
  CODE_LENGTH: 8,
});
