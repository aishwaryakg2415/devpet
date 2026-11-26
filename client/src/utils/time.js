/** Compact duration for countdowns: "40m", "9h", "2d 3h". */
export function formatHours(hours) {
  if (hours < 1) return `${Math.max(1, Math.round(hours * 60))}m`;
  if (hours < 24) return `${Math.round(hours)}h`;
  const days = Math.floor(hours / 24);
  const rest = Math.round(hours % 24);
  return rest ? `${days}d ${rest}h` : `${days}d`;
}

export function timeAgo(hours) {
  if (hours < 1) return 'less than an hour ago';
  return `${formatHours(hours)} ago`;
}

/** Pets sleep through the user's local night. */
export const NIGHT = Object.freeze({ START_HOUR: 22, END_HOUR: 7 });

export function isNightTime(date = new Date()) {
  const hour = date.getHours();
  return hour >= NIGHT.START_HOUR || hour < NIGHT.END_HOUR;
}
