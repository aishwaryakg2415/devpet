import { env } from '../config/env.js';
import { Activity } from '../models/Activity.js';
import { petSummary, publicName } from './publicIdentity.js';

export const FEED_SIZE = 30;

// Set by realtime/socket.js when the server starts; a no-op in tests and scripts.
let broadcast = () => {};

export function setBroadcaster(fn) {
  broadcast = fn ?? (() => {});
}

export function serializeActivity(activity) {
  return {
    id: activity._id.toString(),
    type: activity.type,
    who: activity.who,
    pet: activity.pet,
    detail: activity.detail ?? {},
    at: activity.createdAt,
  };
}

/**
 * Records a public feed event and pushes it to everyone watching live.
 * The feed is a nice-to-have: failures are logged, never thrown, so they can't
 * break the feeding or adoption that triggered them.
 */
export async function recordActivity(type, { user, pet, detail = {} }) {
  try {
    const activity = await Activity.create({ type, who: publicName(user), pet: petSummary(pet), detail });
    const payload = serializeActivity(activity);
    broadcast(payload);
    return payload;
  } catch (err) {
    if (!env.isTest) console.error('[feed] could not record activity:', err);
    return null;
  }
}

/** A meal, plus the evolution it caused (if any), as feed events. */
export async function recordMeal({ user, pet, detail, evolution }) {
  await recordActivity('fed', { user, pet, detail });
  if (evolution) await recordActivity('evolved', { user, pet, detail: { from: evolution.from, to: evolution.to } });
}

export async function recentActivity(limit = FEED_SIZE) {
  const items = await Activity.find().sort({ createdAt: -1, _id: -1 }).limit(limit);
  return items.map(serializeActivity);
}
