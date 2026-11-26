import { DAILY_GOAL, FEEDING } from '../config/petConfig.js';
import { themeForDay } from '../config/weeklyThemes.js';
import { Feeding } from '../models/Feeding.js';
import { Problem } from '../models/Problem.js';
import { AppError } from '../utils/AppError.js';
import { dayKey } from '../utils/day.js';
import { recordMeal } from './activityService.js';
import { applyMeal, findLivingPet } from './petService.js';
import { dailyProblemFor } from './problemService.js';
import { streakAfterActivity } from './streakService.js';

const ALREADY_ANSWERED = "You've already answered that question.";
const GOAL_REACHED = "You've hit today's goal. Come back tomorrow!";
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
 * Creates a feeding record. The unique (user, source, dayKey, slot) index means a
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

/**
 * Today's quiz state for the user:
 *   goal / answered  how many questions they want today and have answered
 *   problem, result  the next question (result null), or once the goal is met,
 *                    the last one answered with its result
 *   leetcode         bonus state for the last answered question, if it links to LeetCode
 *   theme            this week's featured topics
 */
export async function todaysProblem(user, now = new Date()) {
  const today = dayKey(now, user.timezone);
  const goal = user.dailyGoal ?? DAILY_GOAL.DEFAULT;
  const theme = themeForDay(today);

  const feedings = await Feeding.find({ user: user._id, dayKey: today, source: { $in: ['problem', 'leetcode'] } }).sort({
    slot: 1,
  });
  const answers = feedings.filter((f) => f.source === 'problem');
  const claimed = feedings.find((f) => f.source === 'leetcode');
  const lastAnswer = answers.at(-1) ?? null;
  const lastProblem = lastAnswer ? await Problem.findById(lastAnswer.problem) : null;

  const base = {
    dayKey: today,
    goal,
    answered: answers.length,
    theme: { id: theme.id, label: theme.label },
    leetcode: lastProblem ? leetcodeBonus(lastProblem, claimed) : null,
    lastAnswer,
    lastProblem,
  };

  if (answers.length >= goal) {
    return { ...base, problem: lastProblem, result: lastAnswer ? answerResult(lastAnswer, lastProblem) : null };
  }
  const problem = await dailyProblemFor(user, today, answers.length, now);
  return { ...base, problem, result: null };
}

/**
 * Answers the user's next daily question and feeds the pet. Up to their daily
 * goal per day, one attempt each: right answers earn the full meal, wrong ones
 * a smaller one. The day's first answer counts towards the streak.
 */
export async function answerTodaysProblem(user, { problemId, answerIndex }, now = new Date()) {
  const pet = await requireLivingPet(user, now);

  const { dayKey: today, goal, answered, problem, result } = await todaysProblem(user, now);
  if (result || answered >= goal) throw AppError.conflict(GOAL_REACHED);
  if (!problem || problem._id.toString() !== problemId) {
    throw AppError.badRequest("That isn't your current question. Reload to get it.");
  }
  if (answerIndex >= problem.options.length) throw AppError.badRequest('That answer is not one of the options');

  const correct = answerIndex === problem.correctIndex;
  const reward = correct ? FEEDING.PROBLEM_CORRECT : FEEDING.PROBLEM_WRONG;

  // Claim this question's slot before touching the pet, so a racing duplicate changes nothing.
  const feeding = await recordFeeding(
    {
      pet: pet._id,
      user: user._id,
      source: 'problem',
      points: reward.xp,
      dayKey: today,
      slot: answered,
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

  const claimed = await Feeding.exists({ user: user._id, source: 'leetcode', dayKey: today });
  return {
    dayKey: today,
    goal,
    answered: answered + 1,
    problem,
    result: answerResult(feeding, problem),
    leetcode: leetcodeBonus(problem, claimed),
    evolution,
    pet,
    user,
  };
}

/**
 * Honour system: the user says they also solved the question they just
 * answered on LeetCode. LeetCode has no official API to verify this, so the
 * reward is deliberately small and once per day.
 */
export async function claimLeetcodeBonus(user, now = new Date()) {
  const pet = await requireLivingPet(user, now);

  const { dayKey: today, goal, answered, lastAnswer, lastProblem, leetcode } = await todaysProblem(user, now);
  if (!lastAnswer) throw AppError.conflict("Answer today's question first");
  if (!leetcode) throw AppError.badRequest("That question isn't linked to a LeetCode problem");
  if (leetcode.claimed) throw AppError.conflict(ALREADY_CLAIMED);

  const reward = FEEDING.LEETCODE_BONUS;
  await recordFeeding(
    { pet: pet._id, user: user._id, source: 'leetcode', points: reward.xp, dayKey: today, problem: lastProblem._id },
    ALREADY_CLAIMED,
  );

  const evolution = await applyMeal(pet, reward, user, now);
  Object.assign(user, streakAfterActivity(user, today));
  await user.save();
  await recordMeal({ user, pet, detail: { source: 'leetcode' }, evolution });

  return {
    dayKey: today,
    goal,
    answered,
    problem: lastProblem,
    result: answerResult(lastAnswer, lastProblem),
    leetcode: leetcodeBonus(lastProblem, true),
    evolution,
    pet,
    user,
  };
}
