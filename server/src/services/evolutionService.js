import { EVOLUTION_XP, FORM_RULES, STAGES } from '../config/petConfig.js';
import { Feeding } from '../models/Feeding.js';
import { hourIn } from '../utils/day.js';

const MS_PER_DAY = 24 * 60 * 60 * 1000;
const FIX_WORDS = /\b(fix(es|ed)?|bug(s|fix)?|debug(ging)?|hotfix|patch(ed)?|issue)\b/i;

/** The highest stage whose XP threshold has been reached. */
export function stageForXp(xp) {
  return STAGES.filter((stage) => xp >= EVOLUTION_XP[stage]).at(-1);
}

/** The next stage and the total XP it needs, or null for adults. */
export function nextStage(stage) {
  const next = STAGES[STAGES.indexOf(stage) + 1];
  return next ? { stage: next, xp: EVOLUTION_XP[next] } : null;
}

/**
 * Picks a special form from habits (pure, for testing):
 *   commits:     [{ message, committedAt }] from GitHub feedings in the window
 *   correctDays: number of days with a correct daily answer in the window
 */
export function formFromHabits({ commits, correctDays }, timezone = 'UTC') {
  const share = (predicate) => commits.filter(predicate).length / commits.length;
  const enoughCommits = commits.length >= FORM_RULES.MIN_COMMITS;
  const atNight = ({ committedAt }) => {
    const hour = hourIn(committedAt, timezone);
    return hour >= FORM_RULES.NIGHT_START_HOUR || hour < FORM_RULES.NIGHT_END_HOUR;
  };

  if (enoughCommits && share((c) => FIX_WORDS.test(c.message)) >= FORM_RULES.DEBUGGER_MIN_SHARE) return 'debugger';
  if (enoughCommits && share(atNight) >= FORM_RULES.NIGHT_OWL_MIN_SHARE) return 'night-owl';
  if (correctDays >= FORM_RULES.CLEAN_CODER_MIN_CORRECT_DAYS) return 'clean-coder';
  return null;
}

/** Loads the owner's recent habits from their feedings and picks a form. */
export async function decideForm(user, now = new Date()) {
  const since = new Date(now.getTime() - FORM_RULES.WINDOW_DAYS * MS_PER_DAY);
  const feedings = await Feeding.find({ user: user._id, createdAt: { $gte: since } }).lean();

  const commits = feedings.filter((f) => f.source === 'github').flatMap((f) => f.commits ?? []);
  const correctDays = new Set(feedings.filter((f) => f.source === 'problem' && f.correct).map((f) => f.dayKey)).size;
  return formFromHabits({ commits, correctDays }, user.timezone);
}

/**
 * Moves the pet up to the stage its XP has earned (never down) and, on
 * reaching adulthood, picks its form. Does not save.
 * @returns {Promise<{ from: string, to: string, form: string|null } | null>} what changed
 */
export async function evolve(pet, user, now = new Date()) {
  const earned = stageForXp(pet.xp);
  if (STAGES.indexOf(earned) <= STAGES.indexOf(pet.stage)) return null;

  const from = pet.stage;
  pet.stage = earned;
  if (earned === 'adult' && !pet.form) pet.form = await decideForm(user, now);
  return { from, to: earned, form: pet.form };
}
