import mongoose from 'mongoose';

export const TOPICS = Object.freeze([
  'arrays',
  'hashing',
  'two-pointers',
  'sliding-window',
  'stack',
  'queue',
  'binary-search',
  'linked-list',
  'trees',
  'graphs',
  'heap',
  'dp',
  'recursion',
  'backtracking',
  'bit',
  'sorting',
  'complexity',
]);
export const DIFFICULTIES = Object.freeze(['easy', 'medium', 'hard']);

const problemSchema = new mongoose.Schema({
  question: { type: String, required: true, trim: true },
  // Optional code snippet shown under the question.
  code: { type: String, default: null },
  options: {
    type: [String],
    validate: { validator: (opts) => opts.length >= 2 && opts.length <= 6, message: 'Need 2-6 options' },
  },
  correctIndex: {
    type: Number,
    required: true,
    min: 0,
    validate: {
      validator(index) {
        return index < this.options.length;
      },
      message: 'correctIndex must point at one of the options',
    },
  },
  difficulty: { type: String, enum: DIFFICULTIES, default: 'easy' },
  topic: { type: String, enum: TOPICS, required: true },
  // Scheduled release: the question stays hidden until this date (null = always available).
  availableFrom: { type: Date, default: null },
  // The LeetCode problem this question is about, e.g. "two-sum".
  leetcodeSlug: { type: String, default: null, match: /^[a-z0-9-]+$/ },
  explanation: { type: String, required: true },
});

// Many questions share wording ("What does this print?"), so question + code is the natural key.
problemSchema.index({ question: 1, code: 1 }, { unique: true, name: 'question_code' });

export const Problem = mongoose.model('Problem', problemSchema);
