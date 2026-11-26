import { Pet } from '../models/Pet.js';
import { User } from '../models/User.js';
import { petSummary, publicName } from './publicIdentity.js';
import { effectiveStreak } from './streakService.js';

/** Data for the public pages (no login). People appear via publicIdentity, never by email. */

const MS_PER_DAY = 24 * 60 * 60 * 1000;
export const GRAVEYARD_PAGE_SIZE = 20;
export const LEADERBOARD_SIZE = 20;

/** Dead pets, most recent first. */
export async function graveyard(page = 1) {
  const filter = { isAlive: false };
  const [total, pets] = await Promise.all([
    Pet.countDocuments(filter),
    Pet.find(filter)
      .sort({ diedAt: -1, _id: -1 })
      .skip((page - 1) * GRAVEYARD_PAGE_SIZE)
      .limit(GRAVEYARD_PAGE_SIZE)
      .populate('owner', 'githubUsername')
      .lean(),
  ]);

  return {
    page,
    pages: Math.max(1, Math.ceil(total / GRAVEYARD_PAGE_SIZE)),
    total,
    pets: pets.map((pet) => ({
      id: pet._id.toString(),
      ...petSummary(pet),
      xp: pet.xp,
      owner: publicName(pet.owner),
      sharedWith: pet.keepers?.length ?? 0, // friends who looked after it too
      bornAt: pet.createdAt,
      diedAt: pet.diedAt,
      daysLived: Math.max(0, Math.floor((pet.diedAt - pet.createdAt) / MS_PER_DAY)),
    })),
  };
}

/** Longest streaks of all time, with each person's current streak and living pet. */
export async function leaderboard(now = new Date()) {
  const users = await User.find({ longestStreak: { $gt: 0 } })
    .sort({ longestStreak: -1, createdAt: 1 })
    .limit(LEADERBOARD_SIZE)
    .select('githubUsername longestStreak currentStreak lastActiveDay timezone createdAt')
    .lean();

  // Each person's living pet, whether they own it or share a friend's.
  const ids = users.map((u) => u._id);
  const pets = await Pet.find({ isAlive: true, $or: [{ owner: { $in: ids } }, { keepers: { $in: ids } }] }).lean();
  const petByPerson = new Map(
    pets.flatMap((pet) => [pet.owner, ...(pet.keepers ?? [])].map((id) => [id.toString(), pet])),
  );

  return {
    leaders: users.map((user, i) => {
      const pet = petByPerson.get(user._id.toString());
      return {
        rank: i + 1,
        name: publicName(user),
        longestStreak: user.longestStreak,
        currentStreak: effectiveStreak(user, now),
        pet: pet ? petSummary(pet) : null,
      };
    }),
  };
}
