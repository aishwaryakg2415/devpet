import { themeForDay } from '../config/weeklyThemes.js';
import { PROBLEMS } from '../data/problems.js';
import { Feeding } from '../models/Feeding.js';
import { Problem } from '../models/Problem.js';

const naturalKey = ({ question, code }) => `${question}
${code ?? ''}`;

/**
 * Inserts any seed questions that aren't in the database yet (matched by
 * question + code). Safe to run on every startup.
 * @returns {Promise<number>} how many were added
 */
export async function seedProblems(problems = PROBLEMS) {
  const existing = new Set((await Problem.find().select('question code').lean()).map(naturalKey));
  const missing = problems.filter((p) => !existing.has(naturalKey(p)));
  if (missing.length) await Problem.create(missing); // create() runs schema validation
  return missing.length;
}

/** 32-bit FNV-1a: a tiny, stable hash so a user's daily pick is deterministic. */
function hash(text) {
  let h = 0x811c9dc5;
  for (let i = 0; i < text.length; i += 1) {
    h ^= text.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  return h >>> 0;
}

/** Problems released by `now` (scheduled ones stay hidden until their date). */
const releasedBy = (now) => ({ $or: [{ availableFrom: null }, { availableFrom: { $lte: now } }] });

/**
 * The user's question for one slot of a day (slot 0 = the day's first). Picked
 * deterministically, so reloading never changes it, from released questions
 * they haven't answered yet, preferring this week's theme. Once they've seen
 * everything, the whole bank is fair game again.
 */
export async function dailyProblemFor(user, today, slot = 0, now = new Date()) {
  const seen = await Feeding.distinct('problem', { user: user._id, source: 'problem' });
  const released = releasedBy(now);

  let pool = await Problem.find({ _id: { $nin: seen }, ...released }).select('_id topic').sort({ _id: 1 }).lean();
  if (!pool.length) pool = await Problem.find(released).select('_id topic').sort({ _id: 1 }).lean();
  if (!pool.length) return null;

  const { topics } = themeForDay(today);
  const themed = pool.filter((p) => topics.includes(p.topic));
  const candidates = themed.length ? themed : pool;

  const pick = candidates[hash(`${user._id}:${today}:${slot}`) % candidates.length];
  return Problem.findById(pick._id);
}

/** What the client sees before answering: never the answer or explanation. */
export function publicProblem(problem) {
  return {
    id: problem._id.toString(),
    topic: problem.topic,
    difficulty: problem.difficulty,
    question: problem.question,
    code: problem.code,
    options: problem.options,
    leetcodeUrl: problem.leetcodeSlug ? `https://leetcode.com/problems/${problem.leetcodeSlug}/` : null,
  };
}
