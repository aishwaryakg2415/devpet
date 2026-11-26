/**
 * Calendar-day helpers. A "day key" is a YYYY-MM-DD string in the user's own
 * timezone, so "once per day" and streaks follow their local midnight.
 */

const formatters = new Map();

function formatterFor(timeZone) {
  if (!formatters.has(timeZone)) {
    // en-CA formats dates as YYYY-MM-DD.
    formatters.set(
      timeZone,
      new Intl.DateTimeFormat('en-CA', { timeZone, year: 'numeric', month: '2-digit', day: '2-digit' }),
    );
  }
  return formatters.get(timeZone);
}

export function isValidTimeZone(timeZone) {
  try {
    formatterFor(timeZone);
    return true;
  } catch {
    return false;
  }
}

export function dayKey(date = new Date(), timeZone = 'UTC') {
  return formatterFor(timeZone).format(date);
}

/** The day before a day key, e.g. "2026-03-01" -> "2026-02-28". */
export function previousDayKey(key) {
  const date = new Date(`${key}T00:00:00Z`);
  date.setUTCDate(date.getUTCDate() - 1);
  return date.toISOString().slice(0, 10);
}

const hourFormatters = new Map();

/** The hour (0-23) of an instant on the clock in `timeZone`. */
export function hourIn(date, timeZone = 'UTC') {
  if (!hourFormatters.has(timeZone)) {
    hourFormatters.set(timeZone, new Intl.DateTimeFormat('en-GB', { timeZone, hour: '2-digit', hourCycle: 'h23' }));
  }
  return Number(hourFormatters.get(timeZone).format(date));
}
