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

/**
 * The user's problem for a given day. Once answered, it's the one they
 * answered. Before that, it's picked deterministically from the problems they
 * haven't seen yet (all problems once they've done every one), so reloading
 * the page never changes the question.
 */
export async function dailyProblemFor(user, today) {
  const answered = await Feeding.findOne({ user: user._id, source: 'problem', dayKey: today });
  if (answered) return Problem.findById(answered.problem);

  const seen = await Feeding.distinct('problem', { user: user._id, source: 'problem' });
  let pool = await Problem.find({ _id: { $nin: seen } }).select('_id').sort({ _id: 1 }).lean();
  if (!pool.length) pool = await Problem.find().select('_id').sort({ _id: 1 }).lean();
  if (!pool.length) return null;

  const pick = pool[hash(`${user._id}:${today}`) % pool.length];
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
