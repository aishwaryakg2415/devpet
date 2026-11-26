import mongoose from 'mongoose';
import { env } from '../config/env.js';
import { FEEDING } from '../config/petConfig.js';
import { Feeding } from '../models/Feeding.js';
import { User } from '../models/User.js';
import { AppError } from '../utils/AppError.js';
import { decrypt, encrypt } from '../utils/crypto.js';
import { dayKey, previousDayKey } from '../utils/day.js';
import { exchangeCode, fetchViewer, searchCommits } from './githubClient.js';
import { recordMeal } from './activityService.js';
import { applyMeal, findLivingPet } from './petService.js';
import { streakAfterActivity } from './streakService.js';

const SYNC_IN_PROGRESS = 'A GitHub check is already running. Try again in a moment.';

export function requireGithubConfigured() {
  if (!env.GITHUB.configured) throw new AppError(503, 'GitHub sign-in is not set up on this server.');
}

/** Links the GitHub account behind an OAuth code to a DevPet user. */
export async function linkGithub(user, code) {
  requireGithubConfigured();
  const token = await exchangeCode(code);
  const viewer = await fetchViewer(token);

  const owner = await User.findOne({ githubId: viewer.id, _id: { $ne: user._id } });
  if (owner) throw AppError.conflict(`@${viewer.login} is already linked to another DevPet account.`);

  user.githubId = viewer.id;
  user.githubUsername = viewer.login;
  user.githubToken = encrypt(token);
  await user.save();
  return user;
}

export async function unlinkGithub(user) {
  // Unset rather than null: the sparse unique index on githubId ignores missing fields only.
  await User.updateOne({ _id: user._id }, { $unset: { githubId: 1, githubUsername: 1, githubToken: 1 } });
}

/** The meal for `n` newly counted commits: the per-commit reward times n. */
function commitReward(n) {
  return Object.fromEntries(Object.entries(FEEDING.GITHUB_PER_COMMIT).map(([stat, amount]) => [stat, amount * n]));
}

const counted = (commitCount) => Math.min(commitCount, FEEDING.GITHUB_DAILY_COMMIT_CAP);

function todaySummary(feeding, extra = {}) {
  const commits = feeding?.commits?.length ?? 0;
  return {
    commits,
    counted: counted(commits),
    cap: FEEDING.GITHUB_DAILY_COMMIT_CAP,
    perCommit: FEEDING.GITHUB_PER_COMMIT,
    ...extra,
  };
}

/** What the GitHub card shows: whether it's available, linked, and today's tally. */
export async function githubStatus(user, now = new Date()) {
  const today = dayKey(now, user.timezone);
  const feeding = user.githubUsername
    ? await Feeding.findOne({ user: user._id, source: 'github', dayKey: today })
    : null;
  return {
    configured: env.GITHUB.configured,
    linked: Boolean(user.githubUsername),
    username: user.githubUsername ?? null,
    today: todaySummary(feeding),
  };
}

/**
 * Checks GitHub for the user's commits today (their timezone) and feeds the
 * pet for each new one, up to the daily cap. Commits past the cap are still
 * recorded, just not rewarded. Safe to call repeatedly: known commits are skipped.
 */
export async function syncCommits(user, now = new Date()) {
  if (!user.githubUsername) throw AppError.conflict('Connect GitHub first');
  const pet = await findLivingPet(user._id, now);
  if (!pet) throw AppError.conflict('You need a living pet to feed');

  const { githubToken } = await User.findById(user._id).select('+githubToken').lean();
  const token = githubToken ? decrypt(githubToken) : undefined;

  const today = dayKey(now, user.timezone);
  // Search by UTC date from yesterday, then keep only commits that fall on the user's today.
  const commits = (await searchCommits(user.githubUsername, previousDayKey(today), token)).filter(
    (c) => dayKey(c.committedAt, user.timezone) === today,
  );

  let feeding = await Feeding.findOne({ user: user._id, source: 'github', dayKey: today });
  const known = new Set(feeding?.commits.map((c) => c.sha) ?? []);
  const fresh = commits.filter((c) => !known.has(c.sha));
  if (!fresh.length) return { today: todaySummary(feeding, { newCommits: 0, reward: null }), evolution: null, pet, user };

  const before = counted(known.size);
  const after = counted(known.size + fresh.length);
  const reward = after > before ? commitReward(after - before) : null;

  feeding ??= new Feeding({ pet: pet._id, user: user._id, source: 'github', dayKey: today, points: 0, commits: [] });
  feeding.commits.push(...fresh);
  feeding.points += reward?.xp ?? 0;
  try {
    await feeding.save();
  } catch (err) {
    // A racing sync created today's record (duplicate key) or updated it first (version clash).
    if (err?.code === 11000 || err instanceof mongoose.Error.VersionError) throw AppError.conflict(SYNC_IN_PROGRESS);
    throw err;
  }

  let evolution = null;
  if (reward) {
    evolution = await applyMeal(pet, reward, user, now);
    Object.assign(user, streakAfterActivity(user, today));
    await user.save();
    await recordMeal({ user, pet, detail: { source: 'github', commits: after - before }, evolution });
  }

  return { today: todaySummary(feeding, { newCommits: fresh.length, reward }), evolution, pet, user };
}
