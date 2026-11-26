import { STAT_MAX } from '../config/petConfig.js';
import { Pet } from '../models/Pet.js';
import { User } from '../models/User.js';
import { recordActivity } from './activityService.js';
import { evolve } from './evolutionService.js';
import { computeStats } from './petStats.js';

/** Pets a user looks after: ones they own and ones shared with them. */
export const caredForBy = (userId) => ({ $or: [{ owner: userId }, { keepers: userId }] });

/**
 * Returns the user's living pet (owned or shared), or null. If decay has
 * already killed it, the death is persisted now so the pet can't be fed back
 * from the grave (the daily cron job catches pets nobody has looked at).
 */
export async function findLivingPet(userId, now = new Date()) {
  const pet = await Pet.findOne({ ...caredForBy(userId), isAlive: true });
  if (!pet) return null;

  const stats = computeStats(pet, now);
  if (!stats.isAlive) {
    await markDead(pet, stats.diedAt);
    return null;
  }
  return pet;
}

const MS_PER_DAY = 24 * 60 * 60 * 1000;

export async function markDead(pet, diedAt = new Date()) {
  pet.isAlive = false;
  pet.diedAt = diedAt;
  pet.hunger = 0;
  pet.mood = 0;
  pet.health = 0;
  await pet.save();

  const owner = await User.findById(pet.owner).select('githubUsername');
  const daysLived = Math.max(0, Math.floor((diedAt - pet.createdAt) / MS_PER_DAY));
  await recordActivity('died', { user: owner, pet, detail: { daysLived } });
  return pet;
}

/**
 * Feeds a living pet: takes a fresh snapshot of its decayed stats, adds the
 * reward on top (capped at STAT_MAX), restarts the decay clock and evolves the
 * pet if the new XP crosses a stage threshold.
 * @returns {Promise<{ from, to, form } | null>} the evolution that happened, if any
 */
export async function applyMeal(pet, reward, feeder, now = new Date()) {
  const current = computeStats(pet, now);
  pet.hunger = Math.min(STAT_MAX, current.hunger + reward.hunger);
  pet.mood = Math.min(STAT_MAX, current.mood + reward.mood);
  pet.health = Math.min(STAT_MAX, current.health + reward.health);
  pet.xp += reward.xp;
  pet.lastFedAt = now;
  // The feeder's habits decide the adult form (for shared pets, whoever's meal tips it over).
  const evolution = await evolve(pet, feeder, now);
  await pet.save();
  return evolution;
}

/** The user's most recently deceased pet (owned or shared), used to tell them what happened. */
export function findLatestDeadPet(userId) {
  return Pet.findOne({ ...caredForBy(userId), isAlive: false }).sort({ diedAt: -1 });
}
