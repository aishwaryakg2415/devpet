/**
 * How people and pets appear on public pages (leaderboard, graveyard, live
 * feed). Never exposes emails: a person shows as their GitHub @username if
 * they connected GitHub, otherwise as a stable anonymous handle from their id.
 */
export function publicName(user) {
  if (!user) return 'a coder';
  return user.githubUsername ? `@${user.githubUsername}` : `coder-${user._id.toString().slice(-4)}`;
}

export const petSummary = (pet) => ({ name: pet.name, species: pet.species, stage: pet.stage, form: pet.form ?? null });
