import mongoose from 'mongoose';
import { FORMS, PET_NAME, SPECIES, STAGES, STAT_MAX, STARTING_STATS } from '../config/petConfig.js';

const stat = (initial) => ({ type: Number, min: 0, max: STAT_MAX, default: initial });

/**
 * hunger / mood / health are a snapshot taken at `lastFedAt`, not live values.
 * Always read current stats through services/petStats.js.
 */
const petSchema = new mongoose.Schema(
  {
    owner: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    // Friends who share this pet (not including the owner). Their coding feeds it too.
    keepers: { type: [{ type: mongoose.Schema.Types.ObjectId, ref: 'User' }], default: [] },
    name: {
      type: String,
      required: true,
      trim: true,
      minlength: PET_NAME.MIN,
      maxlength: PET_NAME.MAX,
    },
    species: { type: String, enum: SPECIES, required: true },
    stage: { type: String, enum: STAGES, default: 'egg' },
    // Special adult form picked from the owner's habits (evolutionService). Null until/unless earned.
    form: { type: String, enum: [...FORMS, null], default: null },
    xp: { type: Number, default: 0, min: 0 },
    hunger: stat(STARTING_STATS.hunger),
    mood: stat(STARTING_STATS.mood),
    health: stat(STARTING_STATS.health),
    lastFedAt: { type: Date, default: Date.now },
    isAlive: { type: Boolean, default: true },
    diedAt: { type: Date, default: null },
  },
  { timestamps: { createdAt: true, updatedAt: false } },
);

// A user can have many dead pets (graveyard) but only one living pet...
petSchema.index(
  { owner: 1 },
  { unique: true, partialFilterExpression: { isAlive: true }, name: 'one_living_pet_per_owner' },
);
// ...and can keep at most one living shared pet. (A unique multikey index treats
// empty arrays as duplicates of each other, hence the `keepers.0` filter.)
petSchema.index(
  { keepers: 1 },
  {
    unique: true,
    partialFilterExpression: { isAlive: true, 'keepers.0': { $exists: true } },
    name: 'one_living_shared_pet_per_keeper',
  },
);

export const Pet = mongoose.model('Pet', petSchema);
