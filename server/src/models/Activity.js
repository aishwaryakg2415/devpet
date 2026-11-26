import mongoose from 'mongoose';
import { FORMS, SPECIES, STAGES } from '../config/petConfig.js';

export const ACTIVITY_TYPES = Object.freeze(['adopted', 'joined', 'fed', 'evolved', 'died']);
const KEEP_FOR_SECONDS = 7 * 24 * 60 * 60;

/**
 * One public live-feed event. Stores display data only (public name, pet
 * summary), never emails or ids, and MongoDB deletes it after 7 days.
 */
const activitySchema = new mongoose.Schema(
  {
    type: { type: String, enum: ACTIVITY_TYPES, required: true },
    who: { type: String, required: true },
    pet: {
      name: { type: String, required: true },
      species: { type: String, enum: SPECIES, required: true },
      stage: { type: String, enum: STAGES, required: true },
      form: { type: String, enum: [...FORMS, null], default: null },
    },
    // Small per-type extras, e.g. { source: 'github', commits: 2 }, { to: 'teen' } or { with: '@owner' }.
    detail: { type: mongoose.Schema.Types.Mixed, default: {} },
  },
  { timestamps: { createdAt: true, updatedAt: false } },
);

activitySchema.index({ createdAt: 1 }, { expireAfterSeconds: KEEP_FOR_SECONDS, name: 'expire_after_7_days' });

export const Activity = mongoose.model('Activity', activitySchema);
