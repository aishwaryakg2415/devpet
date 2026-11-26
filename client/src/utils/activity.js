import { formInfo } from './forms.js';
import { speciesInfo } from './species.js';
import { formatHours } from './time.js';

/** One readable line for a live-feed event. */
export function activityText({ type, who, pet, detail }) {
  const species = speciesInfo(pet.species).label.toLowerCase();
  switch (type) {
    case 'adopted':
      return `${who} adopted ${pet.name} the ${species}.`;
    case 'joined':
      return `${who} is now co-raising ${pet.name} with ${detail.with}.`;
    case 'fed':
      if (detail.source === 'github') {
        const n = detail.commits ?? 1;
        return `${who} pushed ${n} commit${n === 1 ? '' : 's'} to feed ${pet.name}.`;
      }
      if (detail.source === 'leetcode') return `${who} solved a LeetCode problem for ${pet.name}.`;
      return detail.correct
        ? `${who} cracked today's DSA question. ${pet.name} is full!`
        : `${who} tried today's DSA question. ${pet.name} got a snack.`;
    case 'evolved': {
      const form = formInfo(pet.form);
      return `${pet.name} evolved into ${detail.to === 'adult' ? 'an' : 'a'} ${detail.to}${form ? `: ${form.label}` : ''}!`;
    }
    case 'died':
      return `${pet.name} passed away after ${detail.daysLived} day${detail.daysLived === 1 ? '' : 's'}. RIP.`;
    default:
      return `${who} did something with ${pet.name}.`;
  }
}

export const ACTIVITY_STYLE = {
  adopted: { label: 'New', badge: 'bg-sky' },
  joined: { label: 'Friends', badge: 'bg-plum' },
  fed: { label: 'Fed', badge: 'bg-moss' },
  evolved: { label: 'Evolved', badge: 'bg-butter' },
  died: { label: 'RIP', badge: 'bg-[#cfd3dc]' },
};

export function timeAgo(at, now = new Date()) {
  const hours = (now - new Date(at)) / 3_600_000;
  if (hours < 1 / 60) return 'just now';
  return `${formatHours(hours)} ago`;
}
