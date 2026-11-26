/**
 * How each pet condition (computed by the server) looks on the pet screen.
 * `display` adds "sleeping", which depends on the viewer's local time.
 */
const MOODS = {
  happy: {
    label: 'Happy',
    badge: 'bg-moss',
    effect: 'fx-hop',
    speed: 1.25,
    says: "Ship it! I'm feeling great.",
    egg: 'The egg is warm and wiggly.',
  },
  content: {
    label: 'Content',
    badge: 'bg-sky',
    effect: '',
    speed: 1,
    says: 'All good. Got any code for me?',
    egg: 'The egg rests quietly.',
  },
  sad: {
    label: 'Lonely',
    badge: 'bg-plum',
    effect: 'fx-faded',
    speed: 0.6,
    says: "It's been a while... let's code together?",
    egg: 'The egg feels a little cold.',
  },
  hungry: {
    label: 'Hungry',
    badge: 'bg-butter',
    effect: '',
    speed: 0.6,
    says: 'My tummy is rumbling. Solve a puzzle?',
    egg: 'The egg needs warmth. Feed it some code!',
  },
  starving: {
    label: 'Starving',
    badge: 'bg-rose',
    effect: 'fx-shiver fx-faded',
    speed: 0.4,
    says: "I'm starving! Feed me before it's too late!",
    egg: 'The egg is going cold! Feed it now!',
  },
  sleeping: {
    label: 'Sleeping',
    badge: 'bg-plum-soft',
    effect: 'fx-asleep',
    speed: 0.3,
    says: 'Zzz...',
    egg: 'The egg is resting for the night.',
  },
};

// Hungry or starving pets are too hungry to sleep.
const CAN_SLEEP = new Set(['happy', 'content', 'sad']);

/** Picks what the pet screen shows for a condition at this time of day. */
export function petMood(condition, { night = false } = {}) {
  const display = night && CAN_SLEEP.has(condition) ? 'sleeping' : condition;
  return { display, ...(MOODS[display] ?? MOODS.content) };
}
