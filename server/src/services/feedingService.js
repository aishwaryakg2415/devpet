import { FEEDING } from '../config/petConfig.js';
import { Feeding } from '../models/Feeding.js';
import { AppError } from '../utils/AppError.js';
import { dayKey } from '../utils/day.js';
import { recordMeal } from './activityService.js';
import { applyMeal, findLivingPet } from './petService.js';
import { dailyProblemFor } from './problemService.js';
import { streakAfterActivity } from './streakService.js';

const ALREADY_ANSWERED = "You've already answered today's problem. Come back tomorrow!";
const ALREADY_CLAIMED = "You've already claimed today's LeetCode bonus.";

/** The reveal shown after answering: correctness, the answer and what the pet got. */
function answerResult(feeding, problem) {
  const correct = feeding.correct;
  return {
    answerIndex: feeding.answerIndex,
    correct,
    correctIndex: problem.correctIndex,
    explanation: problem.explanation,
    reward: correct ? FEEDING.PROBLEM_CORRECT : FEEDING.PROBLEM_WRONG,
  };
}

/** State of the honour-system LeetCode bonus; null when the problem has no LeetCode link. */
function leetcodeBonus(problem, claimedFeeding) {
  if (!problem.leetcodeSlug) return null;
  return { claimed: Boolean(claimedFeeding), reward: FEEDING.LEETCODE_BONUS };
}

/**
 * Creates a feeding record. The unique (user, source, dayKey) index means a
 * duplicate, even one racing in at the same moment, fails here as a 409.
 */
async function recordFeeding(fields, duplicateMessage) {
  try {
    return await Feeding.create(fields);
  } catch (err) {
    if (err?.code === 11000) throw AppError.conflict(duplicateMessage);
    throw err;
  }
}

async function requireLivingPet(user, now) {
  const pet = await findLivingPet(user._id, now);
  if (!pet) throw AppError.conflict('You need a living pet to feed');
  return pet;
}

/** Today's problem for the user, the result if answered, and the LeetCode bonus state. */
export async function todaysProblem(user, now = new Date()) {
  const today = dayKey(now, user.timezone);
  const problem = await dailyProblemFor(user, today);
  if (!problem) return { dayKey: today, problem: null, result: null, leetcode: null };

  const feedings = await Feeding.find({ user: user._id, dayKey: today, source: { $in: ['problem', 'leetcode'] } });
  const answered = feedings.find((f) => f.source === 'problem');
  const claimed = feedings.find((f) => f.source === 'leetcode');

  return {
    dayKey: today,
    problem,
    result: answered ? answerResult(answered, problem) : null,
    leetcode: leetcodeBonus(problem, claimed),
  };
}

/**
 * Answers today's problem and feeds the pet. One attempt per day: right
 * answers earn the full meal, wrong ones a smaller one. Either way the day
 * counts towards the streak.
 */
export async function answerTodaysProblem(user, { problemId, answerIndex }, now = new Date()) {
  const pet = await requireLivingPet(user, now);

  const { dayKey: today, problem, result, leetcode } = await todaysProblem(user, now);
  if (result) throw AppError.conflict(ALREADY_ANSWERED);
  if (!problem || problem._id.toString() !== problemId) {
    throw AppError.badRequest("That isn't today's problem. Reload to get it.");
  }
  if (answerIndex >= problem.options.length) throw AppError.badRequest('That answer is not one of the options');

  const correct = answerIndex === problem.correctIndex;
  const reward = correct ? FEEDING.PROBLEM_CORRECT : FEEDING.PROBLEM_WRONG;

  // Claim the day before touching the pet, so a racing second answer changes nothing.
  const feeding = await recordFeeding(
    {
      pet: pet._id,
      user: user._id,
      source: 'problem',
      points: reward.xp,
      dayKey: today,
      problem: problem._id,
      answerIndex,
      correct,
    },
    ALREADY_ANSWERED,
  );

  const evolution = await applyMeal(pet, reward, user, now);
  Object.assign(user, streakAfterActivity(user, today));
  await user.save();
  await recordMeal({ user, pet, detail: { source: 'problem', correct }, evolution });

  return { dayKey: today, problem, result: answerResult(feeding, problem), leetcode, evolution, pet, user };
}

/**
 * Honour system: the user says they also solved today's linked problem on
 * LeetCode. LeetCode has no official API to verify this, so the reward is
 * deliberately small, once per day, and only after answering the daily question.
 */
export async function claimLeetcodeBonus(user, now = new Date()) {
  const pet = await requireLivingPet(user, now);

  const { dayKey: today, problem, result, leetcode } = await todaysProblem(user, now);
  if (!result) throw AppError.conflict("Answer today's question first");
  if (!leetcode) throw AppError.badRequest("Today's question isn't linked to a LeetCode problem");
  if (leetcode.claimed) throw AppError.conflict(ALREADY_CLAIMED);

  const reward = FEEDING.LEETCODE_BONUS;
  await recordFeeding(
    { pet: pet._id, user: user._id, source: 'leetcode', points: reward.xp, dayKey: today, problem: problem._id },
    ALREADY_CLAIMED,
  );

  const evolution = await applyMeal(pet, reward, user, now);
  Object.assign(user, streakAfterActivity(user, today));
  await user.save();
  await recordMeal({ user, pet, detail: { source: 'leetcode' }, evolution });

  return { dayKey: today, problem, result, leetcode: leetcodeBonus(problem, true), evolution, pet, user };
}
