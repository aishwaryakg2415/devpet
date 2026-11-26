import { env } from '../config/env.js';
import { setRemindersEnabled } from '../services/reminderService.js';
import { verifyUnsubscribeToken } from '../services/tokenService.js';
import { AppError } from '../utils/AppError.js';

/** GET /api/reminders/settings */
export function getSettings(req, res) {
  res.json({ enabled: req.user.reminders?.enabled ?? true });
}

/** PATCH /api/reminders/settings — { enabled } */
export async function updateSettings(req, res) {
  await setRemindersEnabled(req.user._id, req.body.enabled);
  res.json({ enabled: req.body.enabled });
}

/** GET /api/reminders/unsubscribe?token=... — the link in every email; no login needed. */
export async function unsubscribeLink(req, res) {
  const userId = verifyUnsubscribeToken(req.query.token);
  if (!userId) return res.redirect(`${env.CLIENT_ORIGIN}/unsubscribed?error=invalid`);
  await setRemindersEnabled(userId, false);
  res.redirect(`${env.CLIENT_ORIGIN}/unsubscribed`);
}

/** POST /api/reminders/unsubscribe?token=... — RFC 8058 one-click unsubscribe from the mail app. */
export async function unsubscribeOneClick(req, res) {
  const userId = verifyUnsubscribeToken(req.query.token);
  if (!userId) throw AppError.badRequest('Invalid unsubscribe link');
  await setRemindersEnabled(userId, false);
  res.status(200).json({ enabled: false });
}
