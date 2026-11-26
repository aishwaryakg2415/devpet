import { randomInt } from 'node:crypto';
import { SHARING } from '../config/petConfig.js';
import { Pet } from '../models/Pet.js';
import { PetInvite } from '../models/PetInvite.js';
import { User } from '../models/User.js';
import { AppError } from '../utils/AppError.js';
import { recordActivity } from './activityService.js';
import { findLivingPet } from './petService.js';
import { publicName } from './publicIdentity.js';

// No 0/O, 1/I/L: codes get read out loud and typed on phones.
const CODE_ALPHABET = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
const MS_PER_HOUR = 60 * 60 * 1000;

const isOwner = (pet, userId) => pet.owner.equals(userId);

export const normalizeCode = (code) => code.trim().toUpperCase().replace(/[\s-]/g, '');

function newCode() {
  return Array.from({ length: SHARING.CODE_LENGTH }, () => CODE_ALPHABET[randomInt(CODE_ALPHABET.length)]).join('');
}

async function requireOwnedPet(user) {
  const pet = await findLivingPet(user._id);
  if (!pet) throw AppError.conflict('You need a living pet first');
  if (!isOwner(pet, user._id)) throw new AppError(403, "Only the pet's owner can do that");
  return pet;
}

/** Who looks after a pet, as the pet screen shows it (public names, never emails). */
export async function sharingSummary(pet, viewer) {
  const people = await User.find({ _id: { $in: [pet.owner, ...pet.keepers] } }).select('githubUsername').lean();
  const byId = new Map(people.map((p) => [p._id.toString(), p]));
  const member = (id, role) => ({
    id: id.toString(),
    name: publicName(byId.get(id.toString())),
    role,
    you: id.equals(viewer._id),
  });

  return {
    role: isOwner(pet, viewer._id) ? 'owner' : 'keeper',
    members: [member(pet.owner, 'owner'), ...pet.keepers.map((id) => member(id, 'keeper'))],
    maxKeepers: SHARING.MAX_KEEPERS,
  };
}

/** The owner's invite code for their pet: the current one if still valid, otherwise a new one. */
export async function createInvite(user, now = new Date()) {
  const pet = await requireOwnedPet(user);
  if (pet.keepers.length >= SHARING.MAX_KEEPERS) {
    throw AppError.conflict(`${pet.name} already has ${SHARING.MAX_KEEPERS} friends looking after it`);
  }

  const existing = await PetInvite.findOne({ pet: pet._id, expiresAt: { $gt: now } }).sort({ expiresAt: -1 });
  if (existing) return existing;

  const expiresAt = new Date(now.getTime() + SHARING.INVITE_TTL_HOURS * MS_PER_HOUR);
  for (let attempt = 0; attempt < 3; attempt += 1) {
    try {
      return await PetInvite.create({ code: newCode(), pet: pet._id, createdBy: user._id, expiresAt });
    } catch (err) {
      if (err?.code !== 11000) throw err; // astronomically rare code clash: try another
    }
  }
  throw new AppError(500, "Couldn't create an invite code, please try again");
}

/**
 * Joins a friend's pet as a keeper. You must not already look after a living
 * pet. The update is a single atomic condition, so two people grabbing the
 * last spot at once can't both get in.
 */
export async function joinByCode(user, rawCode, now = new Date()) {
  const invite = await PetInvite.findOne({ code: normalizeCode(rawCode), expiresAt: { $gt: now } });
  if (!invite) throw AppError.notFound('That invite code is invalid or has expired');

  const target = await findLivingPet(invite.createdBy, now);
  if (!target || !target._id.equals(invite.pet)) throw AppError.notFound('That pet is no longer with us');

  const current = await findLivingPet(user._id, now);
  if (current?._id.equals(target._id)) throw AppError.conflict(`You already look after ${target.name}`);
  if (current) throw AppError.conflict(`You already have a living pet (${current.name}). Each coder looks after one pet.`);

  let pet;
  try {
    pet = await Pet.findOneAndUpdate(
      {
        _id: target._id,
        isAlive: true,
        owner: { $ne: user._id },
        keepers: { $ne: user._id },
        [`keepers.${SHARING.MAX_KEEPERS - 1}`]: { $exists: false }, // room left
      },
      { $push: { keepers: user._id } },
      { new: true },
    );
  } catch (err) {
    if (err?.code === 11000) throw AppError.conflict('You already look after another shared pet');
    throw err;
  }
  if (!pet) throw AppError.conflict(`${target.name} already has ${SHARING.MAX_KEEPERS} friends looking after it`);

  const owner = await User.findById(pet.owner).select('githubUsername');
  await recordActivity('joined', { user, pet, detail: { with: publicName(owner) } });
  return pet;
}

/** A keeper stops looking after a shared pet (they can then adopt their own). */
export async function leaveSharedPet(user) {
  const pet = await Pet.findOneAndUpdate(
    { keepers: user._id, isAlive: true },
    { $pull: { keepers: user._id } },
    { new: true },
  );
  if (!pet) throw AppError.conflict("You aren't sharing anyone's pet");
  return pet;
}

/** The owner removes a keeper from their pet. */
export async function removeKeeper(user, keeperId) {
  const pet = await requireOwnedPet(user);
  if (!pet.keepers.some((id) => id.equals(keeperId))) throw AppError.notFound("That person isn't looking after your pet");
  pet.keepers.pull(keeperId);
  await pet.save();
  return pet;
}
