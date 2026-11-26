import { answerTodaysProblem, claimLeetcodeBonus, todaysProblem } from '../services/feedingService.js';
import { serializePet } from '../services/petStats.js';
import { publicProblem } from '../services/problemService.js';

/** GET /api/problems/today — the question (no answer) and today's result if already answered. */
export async function getToday(req, res) {
  const { dayKey, problem, result, leetcode } = await todaysProblem(req.user);
  res.json({ dayKey, problem: problem && publicProblem(problem), result, leetcode });
}

/** POST /api/problems/today/answer — one attempt per day; feeds the pet. */
export async function answerToday(req, res) {
  const { pet, problem, ...rest } = await answerTodaysProblem(req.user, req.body);
  res.status(201).json({ ...rest, problem: publicProblem(problem), pet: serializePet(pet) });
}

/** POST /api/problems/today/leetcode — honour-system bonus for solving the linked LeetCode problem. */
export async function claimLeetcode(req, res) {
  const { pet, problem, ...rest } = await claimLeetcodeBonus(req.user);
  res.status(201).json({ ...rest, problem: publicProblem(problem), pet: serializePet(pet) });
}
