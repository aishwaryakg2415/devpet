import mongoose from 'mongoose';

export const FEEDING_SOURCES = Object.freeze(['problem', 'leetcode', 'github']);

const commitSchema = new mongoose.Schema(
  {
    sha: { type: String, required: true },
    repo: { type: String, required: true },
    message: { type: String, default: '' },
    committedAt: { type: Date, required: true },
  },
  { _id: false },
);

/**
 * One meal. Problem and LeetCode feedings are single events; a GitHub feeding
 * is one record per day that grows as the user syncs new commits.
 */
const feedingSchema = new mongoose.Schema(
  {
    pet: { type: mongoose.Schema.Types.ObjectId, ref: 'Pet', required: true, index: true },
    user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    source: { type: String, enum: FEEDING_SOURCES, required: true },
    points: { type: Number, required: true, min: 0 }, // XP earned
    // Day key in the user's timezone, so "per day" limits follow their midnight.
    dayKey: { type: String, required: true },
    // Which of the day's questions this was (0 = first). Other sources always use 0.
    slot: { type: Number, default: 0, min: 0 },
    // Problem and LeetCode feedings: the day's problem.
    problem: { type: mongoose.Schema.Types.ObjectId, ref: 'Problem' },
    answerIndex: { type: Number },
    correct: { type: Boolean },
    // GitHub feedings: every commit seen that day (also used for evolution forms).
    commits: { type: [commitSchema], default: undefined },
  },
  {
    timestamps: { createdAt: true, updatedAt: false },
    // Two overlapping GitHub syncs can't both add the same commits: the second save fails.
    optimisticConcurrency: true,
  },
);

// The database itself guarantees at most one feeding per source per slot per
// user per day (so one answer per daily question, one LeetCode bonus, one
// GitHub record), even if two requests arrive at the same moment.
feedingSchema.index(
  { user: 1, source: 1, dayKey: 1, slot: 1 },
  { unique: true, name: 'one_feeding_per_slot_per_day' },
);

export const Feeding = mongoose.model('Feeding', feedingSchema);
