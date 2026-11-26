/**
 * Each calendar week (Monday to Sunday, the user's timezone) features one
 * theme: daily questions come from its topics first, so the quiz feels like a
 * fresh batch every week. Themes rotate in this order and then repeat.
 * Every Problem topic should appear in exactly one theme.
 */
export const WEEKLY_THEMES = Object.freeze([
  { id: 'arrays-hashing', label: 'Arrays & Hashing', topics: ['arrays', 'hashing'] },
  { id: 'pointers-windows', label: 'Two Pointers & Sliding Window', topics: ['two-pointers', 'sliding-window'] },
  { id: 'stacks-queues', label: 'Stacks & Queues', topics: ['stack', 'queue'] },
  { id: 'search-sort', label: 'Searching, Sorting & Big-O', topics: ['binary-search', 'sorting', 'complexity'] },
  { id: 'linked-lists', label: 'Linked Lists', topics: ['linked-list'] },
  { id: 'trees', label: 'Trees', topics: ['trees'] },
  { id: 'graphs-heaps', label: 'Graphs & Heaps', topics: ['graphs', 'heap'] },
  { id: 'dp-recursion', label: 'DP, Recursion & Bits', topics: ['dp', 'recursion', 'backtracking', 'bit'] },
]);

const MS_PER_DAY = 24 * 60 * 60 * 1000;

/**
 * Week number of a day key ("2026-05-10"), counting Monday-to-Sunday weeks
 * since 1970 (1 Jan 1970 was a Thursday, hence the +3).
 */
export function weekNumber(dayKey) {
  const days = Math.floor(Date.parse(`${dayKey}T00:00:00Z`) / MS_PER_DAY);
  return Math.floor((days + 3) / 7);
}

/** The featured theme for the week containing `dayKey`. */
export function themeForDay(dayKey) {
  return WEEKLY_THEMES[weekNumber(dayKey) % WEEKLY_THEMES.length];
}
