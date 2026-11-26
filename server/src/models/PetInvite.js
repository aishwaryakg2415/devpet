import mongoose from 'mongoose';

/** A short code a pet's owner shares so friends can join as keepers. Reusable until it expires. */
const petInviteSchema = new mongoose.Schema(
  {
    code: { type: String, required: true, unique: true },
    pet: { type: mongoose.Schema.Types.ObjectId, ref: 'Pet', required: true, index: true },
    createdBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    expiresAt: { type: Date, required: true },
  },
  { timestamps: { createdAt: true, updatedAt: false } },
);

// MongoDB deletes invites once they expire (lookups also check expiresAt, since the sweep is lazy).
petInviteSchema.index({ expiresAt: 1 }, { expireAfterSeconds: 0, name: 'expire_invites' });

export const PetInvite = mongoose.model('PetInvite', petInviteSchema);
