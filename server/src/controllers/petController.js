import { Pet } from '../models/Pet.js';
import { AppError } from '../utils/AppError.js';
import { recordActivity } from '../services/activityService.js';
import { findLatestDeadPet, findLivingPet } from '../services/petService.js';
import { serializePet } from '../services/petStats.js';
import { createInvite, joinByCode, leaveSharedPet, removeKeeper, sharingSummary } from '../services/sharingService.js';

/** The pet as its keepers see it: live stats plus who shares it. */
async function petForViewer(pet, viewer) {
  return { ...serializePet(pet), sharing: await sharingSummary(pet, viewer) };
}

/**
 * GET /api/pets/me
 * `pet` is the living pet the user owns or shares (or null). When there is
 * none, `lastPet` tells the client whether to show "adopt your first pet" or
 * "your pet passed away".
 */
export async function getMyPet(req, res) {
  const pet = await findLivingPet(req.user._id);
  if (pet) return res.json({ pet: await petForViewer(pet, req.user) });

  const lastPet = await findLatestDeadPet(req.user._id);
  res.json({ pet: null, lastPet: lastPet ? serializePet(lastPet) : null });
}

/** POST /api/pets — adopt a new pet. Only allowed when there is no living pet. */
export async function adoptPet(req, res) {
  if (await findLivingPet(req.user._id)) {
    throw AppError.conflict('You already have a living pet');
  }

  const { name, species, dailyGoal } = req.body;
  if (dailyGoal) {
    req.user.dailyGoal = dailyGoal;
    await req.user.save();
  }
  const pet = await Pet.create({ owner: req.user._id, name, species });
  await recordActivity('adopted', { user: req.user, pet });
  res.status(201).json({ pet: await petForViewer(pet, req.user) });
}

/** POST /api/pets/me/invite — owner only: an invite code friends can use to join. */
export async function invite(req, res) {
  const { code, expiresAt } = await createInvite(req.user);
  res.status(201).json({ code, expiresAt });
}

/** POST /api/pets/join — become a keeper of a friend's pet. */
export async function join(req, res) {
  const pet = await joinByCode(req.user, req.body.code);
  res.status(201).json({ pet: await petForViewer(pet, req.user) });
}

/** POST /api/pets/me/leave — a keeper stops sharing the pet. */
export async function leave(req, res) {
  await leaveSharedPet(req.user);
  res.status(204).end();
}

/** DELETE /api/pets/me/keepers/:userId — owner removes a keeper. */
export async function removeKeeperFromPet(req, res) {
  const pet = await removeKeeper(req.user, req.params.userId);
  res.json({ pet: await petForViewer(pet, req.user) });
}
