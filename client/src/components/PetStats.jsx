import { formatHours, timeAgo } from '../utils/time.js';
import StatBar from './StatBar.jsx';

function hungerHint(pet) {
  if (pet.isStarving) return 'Empty! Health is draining.';
  if (pet.hoursUntilHungry > 0) return `Hungry in ${formatHours(pet.hoursUntilHungry)}`;
  return `Starving in ${formatHours(pet.hoursUntilStarving)}`;
}

function moodHint(mood) {
  if (mood >= 70) return 'Thriving';
  if (mood >= 30) return 'Fades a little each day';
  return 'Lonely. Code together today!';
}

function healthHint(pet) {
  if (pet.isStarving) return `Runs out in ${formatHours(pet.hoursUntilDeath)}`;
  return 'Only drops while starving';
}

/** Hunger / mood / health bars with what happens next if the pet isn't fed. */
export default function PetStats({ pet }) {
  return (
    <section className="card space-y-5" aria-label="Stats">
      <StatBar label="Hunger" value={pet.hunger} color="rose" hint={hungerHint(pet)} />
      <StatBar label="Mood" value={pet.mood} color="sky" hint={moodHint(pet.mood)} />
      <StatBar label="Health" value={pet.health} color="moss" hint={healthHint(pet)} />
      <p className="border-t-4 border-dotted border-ink/20 pt-3 text-center text-lg opacity-70">
        Last fed {timeAgo(pet.hoursSinceFed)}
      </p>
    </section>
  );
}
