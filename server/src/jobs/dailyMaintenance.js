import cron from 'node-cron';
import { Pet } from '../models/Pet.js';
import { User } from '../models/User.js';
import { markDead } from '../services/petService.js';
import { computeStats } from '../services/petStats.js';
import { effectiveStreak } from '../services/streakService.js';

/**
 * Persists what decay-on-read already shows: pets whose health ran out are
 * marked dead (with the moment they died) and lapsed streaks are reset to 0.
 * Reads never depend on this job; it keeps the stored data honest for things
 * like the Graveyard and leaderboard.
 */
export async function runDailyMaintenance(now = new Date()) {
  let petsDied = 0;
  for await (const pet of Pet.find({ isAlive: true })) {
    const stats = computeStats(pet, now);
    if (!stats.isAlive) {
      await markDead(pet, stats.diedAt);
      petsDied += 1;
    }
  }

  let streaksReset = 0;
  for await (const user of User.find({ currentStreak: { $gt: 0 } })) {
    if (effectiveStreak(user, now) === 0) {
      user.currentStreak = 0;
      await user.save();
      streaksReset += 1;
    }
  }

  return { petsDied, streaksReset };
}

// 00:05 UTC daily. Users' days end at different times, which is fine: the
// read path already shows broken streaks and deaths the moment they happen.
const SCHEDULE = '5 0 * * *';

export function scheduleDailyMaintenance() {
  const run = async () => {
    try {
      const { petsDied, streaksReset } = await runDailyMaintenance();
      console.log(`[cron] daily maintenance: ${petsDied} pet(s) died, ${streaksReset} streak(s) reset`);
    } catch (err) {
      console.error('[cron] daily maintenance failed:', err);
    }
  };
  // Also catch up once at startup, in case the server was down at midnight.
  run();
  return cron.schedule(SCHEDULE, run, { timezone: 'UTC' });
}
