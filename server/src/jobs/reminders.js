import cron from 'node-cron';
import { mailConfigured } from '../services/mailer.js';
import { runReminders } from '../services/reminderService.js';

// Every hour on the hour (UTC). Each person's local 9:00-21:59 window is checked per send.
const SCHEDULE = '0 * * * *';

/** Schedules the hourly "your pet is hungry" emails. Returns null when email isn't set up. */
export function scheduleReminders() {
  if (!mailConfigured()) {
    console.warn('[reminders] SMTP_URL is not set: hungry-pet emails are disabled');
    return null;
  }

  return cron.schedule(
    SCHEDULE,
    async () => {
      try {
        const { sent, failed } = await runReminders();
        if (sent || failed) console.log(`[reminders] sent ${sent}, failed ${failed}`);
      } catch (err) {
        console.error('[reminders] run failed:', err);
      }
    },
    { timezone: 'UTC' },
  );
}
