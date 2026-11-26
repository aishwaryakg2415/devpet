export const OPTION_LETTERS = ['A', 'B', 'C', 'D', 'E', 'F'];

const TOPIC_LABELS = {
  arrays: 'Arrays',
  hashing: 'Hashing',
  'two-pointers': 'Two pointers',
  'sliding-window': 'Sliding window',
  stack: 'Stack',
  queue: 'Queue',
  'binary-search': 'Binary search',
  'linked-list': 'Linked list',
  trees: 'Trees',
  graphs: 'Graphs',
  heap: 'Heap',
  dp: 'Dynamic programming',
  recursion: 'Recursion',
  backtracking: 'Backtracking',
  bit: 'Bit tricks',
  sorting: 'Sorting',
  complexity: 'Big-O',
};

export const topicLabel = (topic) => TOPIC_LABELS[topic] ?? topic;

/** "+20 XP · +40 hunger · ..." for a feeding reward. */
export function rewardText(reward) {
  return [`+${reward.xp} XP`, `+${reward.hunger} hunger`, `+${reward.mood} mood`, `+${reward.health} health`].join(' · ');
}

/** Time left until the user's local midnight, when the next question unlocks. */
export function untilMidnight(now = new Date()) {
  const midnight = new Date(now);
  midnight.setHours(24, 0, 0, 0);
  const minutes = Math.ceil((midnight - now) / 60_000);
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  return h ? `${h}h ${m}m` : `${m}m`;
}
