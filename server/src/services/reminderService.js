import { env } from '../config/env.js';
import { REMINDERS } from '../config/petConfig.js';
import { Pet } from '../models/Pet.js';
import { User } from '../models/User.js';
import { dayKey, hourIn } from '../utils/day.js';
import { sendMail } from './mailer.js';
import { computeStats } from './petStats.js';
import { reminderEmail } from './reminderEmail.js';
import { signUnsubscribeToken } from './tokenService.js';

const isDaytime = (now, timezone) => {
  const hour = hourIn(now, timezone);
  return hour >= REMINDERS.SEND_FROM_HOUR && hour < REMINDERS.SEND_UNTIL_HOUR;
};

/**
 * Claims today's reminder for a user. The atomic condition means only one
 * caller (even across several server instances) ever gets `true` per day.
 */
async function claimToday(user, today) {
  const { modifiedCount } = await User.updateOne(
    { _id: user._id, 'reminders.enabled': true, 'reminders.lastSentDay': { $ne: today } },
    { $set: { 'reminders.lastSentDay': today } },
  );
  return modifiedCount === 1;
}

async function releaseClaim(user, today, previous) {
  await User.updateOne(
    { _id: user._id, 'reminders.lastSentDay': today },
    { $set: { 'reminders.lastSentDay': previous ?? null } },
  );
}

/**
 * Emails every keeper (owner and friends) of a hungry or starving pet, at most
 * once a day each and only in their local daytime. Runs hourly.
 * @returns {Promise<{ sent: number, failed: number }>}
 */
export async function runReminders(now = new Date()) {
  let sent = 0;
  let failed = 0;

  for await (const pet of Pet.find({ isAlive: true })) {
    const stats = computeStats(pet, now);
    if (!stats.isAlive || !REMINDERS.CONDITIONS.includes(stats.condition)) continue;

    const people = await User.find({ _id: { $in: [pet.owner, ...pet.keepers] }, 'reminders.enabled': true });
    for (const person of people) {
      if (!isDaytime(now, person.timezone)) continue;
      const today = dayKey(now, person.timezone);
      const previous = person.reminders?.lastSentDay;
      if (!(await claimToday(person, today))) continue;

      try {
        const email = reminderEmail({ pet, stats, unsubscribeToken: signUnsubscribeToken(person._id) });
        await sendMail({ to: person.email, ...email });
        sent += 1;
      } catch (err) {
        // Give the next hourly run a chance to retry.
        await releaseClaim(person, today, previous);
        failed += 1;
        if (!env.isTest) console.error(`[reminders] could not email user ${person._id}:`, err.message);
      }
    }
  }

  return { sent, failed };
}

export async function setRemindersEnabled(userId, enabled) {
  await User.updateOne({ _id: userId }, { $set: { 'reminders.enabled': enabled } });
}
