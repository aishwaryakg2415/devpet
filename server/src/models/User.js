import mongoose from 'mongoose';
import { DAILY_GOAL } from '../config/petConfig.js';
import { effectiveStreak } from '../services/streakService.js';
import { isValidTimeZone } from '../utils/day.js';

const userSchema = new mongoose.Schema(
  {
    email: {
      type: String,
      required: true,
      unique: true,
      lowercase: true,
      trim: true,
    },
    // Never returned by default queries; login opts in with .select('+passwordHash').
    passwordHash: { type: String, required: true, select: false },
    // Filled in by GitHub OAuth (feature 4). Sparse so many users can have none.
    githubId: { type: String, unique: true, sparse: true },
    githubUsername: { type: String, trim: true },
    // OAuth token, AES-GCM encrypted (utils/crypto.js). Never returned by default queries.
    githubToken: { type: String, select: false },
    // IANA timezone from the browser, e.g. "Asia/Kolkata". Decides where "today" ends.
    timezone: { type: String, default: 'UTC', validate: { validator: isValidTimeZone, message: 'Unknown timezone' } },
    currentStreak: { type: Number, default: 0, min: 0 },
    longestStreak: { type: Number, default: 0, min: 0 },
    // Day key (YYYY-MM-DD, user's timezone) of the last day they fed their pet.
    lastActiveDay: { type: String, default: null },
    // How many daily DSA questions the user wants each day.
    dailyGoal: { type: Number, min: DAILY_GOAL.MIN, max: DAILY_GOAL.MAX, default: DAILY_GOAL.DEFAULT },
    // "Your pet is hungry" emails: on unless turned off in Settings or via the unsubscribe link.
    reminders: {
      enabled: { type: Boolean, default: true },
      lastSentDay: { type: String, default: null }, // day key: at most one reminder per day
    },
  },
  {
    timestamps: { createdAt: true, updatedAt: false },
    toJSON: {
      transform(doc, ret) {
        ret.id = ret._id.toString();
        // A streak that lapsed reads as 0 straight away, not only after the nightly job.
        ret.currentStreak = effectiveStreak(doc);
        delete ret._id;
        delete ret.__v;
        delete ret.passwordHash;
        delete ret.githubToken;
        return ret;
      },
    },
  },
);

export const User = mongoose.model('User', userSchema);
