import { CONDITION, DECAY, EVOLUTION_XP } from '../config/petConfig.js';
import { nextStage } from './evolutionService.js';

const MS_PER_HOUR = 60 * 60 * 1000;

const clamp = (value) => Math.min(100, Math.max(0, value));
const round = (value) => Math.round(value * 10) / 10;

/** One word for how the pet is doing; thresholds live in petConfig.CONDITION. */
export function conditionOf({ hunger, mood, isAlive }) {
  if (!isAlive) return 'dead';
  if (hunger === 0) return 'starving';
  if (hunger < CONDITION.HUNGRY_BELOW) return 'hungry';
  if (mood < CONDITION.SAD_MOOD_BELOW) return 'sad';
  if (hunger >= CONDITION.HAPPY_AT_LEAST && mood >= CONDITION.HAPPY_AT_LEAST) return 'happy';
  return 'content';
}

const NO_COUNTDOWNS = Object.freeze({ hoursUntilHungry: null, hoursUntilStarving: null, hoursUntilDeath: null });

/**
 * Hours from now until each upcoming milestone if the pet isn't fed again
 * (0 once a milestone has passed). Lets the UI say "hungry in 9h".
 */
function countdowns(hunger, health) {
  const untilStarving = hunger / DECAY.HUNGER_PER_HOUR;
  return {
    hoursUntilHungry: round(Math.max(0, (hunger - CONDITION.HUNGRY_BELOW) / DECAY.HUNGER_PER_HOUR)),
    hoursUntilStarving: round(untilStarving),
    hoursUntilDeath: round(untilStarving + health / DECAY.HEALTH_PER_STARVING_HOUR),
  };
}

/**
 * Derives a pet's current stats from the snapshot stored at `lastFedAt`.
 * Pure function: no DB access, `now` is injectable for tests.
 *
 *   hunger = snapshotHunger - hoursSinceFed * HUNGER_PER_HOUR
 *   mood   = snapshotMood   - hoursSinceFed * MOOD_PER_HOUR
 *   health = snapshotHealth - hoursStarving * HEALTH_PER_STARVING_HOUR
 *
 * where hoursStarving only counts time after hunger reached 0.
 */
export function computeStats(pet, now = new Date()) {
  const hoursSinceFed = Math.max(0, (now - new Date(pet.lastFedAt)) / MS_PER_HOUR);

  if (!pet.isAlive) {
    return {
      hunger: 0,
      mood: 0,
      health: 0,
      hoursSinceFed: round(hoursSinceFed),
      isStarving: false,
      isAlive: false,
      diedAt: pet.diedAt,
      condition: 'dead',
      ...NO_COUNTDOWNS,
    };
  }

  const hoursUntilStarving = pet.hunger / DECAY.HUNGER_PER_HOUR;
  const hoursStarving = Math.max(0, hoursSinceFed - hoursUntilStarving);

  const hunger = clamp(pet.hunger - hoursSinceFed * DECAY.HUNGER_PER_HOUR);
  const mood = clamp(pet.mood - hoursSinceFed * DECAY.MOOD_PER_HOUR);
  const health = clamp(pet.health - hoursStarving * DECAY.HEALTH_PER_STARVING_HOUR);

  const isAlive = health > 0;
  // When health has run out, work out the exact moment it happened.
  const diedAt = isAlive
    ? null
    : new Date(
        new Date(pet.lastFedAt).getTime() +
          (hoursUntilStarving + pet.health / DECAY.HEALTH_PER_STARVING_HOUR) * MS_PER_HOUR,
      );

  return {
    hunger: round(hunger),
    mood: round(mood),
    health: round(health),
    hoursSinceFed: round(hoursSinceFed),
    isStarving: hunger === 0,
    isAlive,
    diedAt,
    condition: conditionOf({ hunger, mood, isAlive }),
    ...(isAlive ? countdowns(hunger, health) : NO_COUNTDOWNS),
  };
}

/** The public shape of a pet: stored identity fields plus live stats. */
export function serializePet(pet, now = new Date()) {
  return {
    id: pet._id.toString(),
    owner: pet.owner.toString(),
    name: pet.name,
    species: pet.species,
    stage: pet.stage,
    form: pet.form,
    xp: pet.xp,
    stageXp: EVOLUTION_XP[pet.stage], // XP at which the current stage began
    nextStage: pet.isAlive ? nextStage(pet.stage) : null,
    lastFedAt: pet.lastFedAt,
    createdAt: pet.createdAt,
    ...computeStats(pet, now),
  };
}
