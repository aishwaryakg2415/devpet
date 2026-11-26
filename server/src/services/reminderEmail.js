import { env } from '../config/env.js';

/** Escapes text for HTML. Pet names are user input, so everything dynamic goes through this. */
export function escapeHtml(value) {
  return String(value).replace(/[&<>"']/g, (ch) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[ch]);
}

function formatHours(hours) {
  if (hours < 1) return 'under an hour';
  if (hours < 24) return `${Math.round(hours)} hours`;
  return `${Math.round(hours / 24)} days`;
}

const COLORS = { paper: '#e8e4cf', panel: '#f6f3e4', ink: '#2b2a3a', rose: '#e08a8a', moss: '#8fae5d', sky: '#7fa6c9' };
const FONT = "'Courier New', Courier, monospace"; // email clients can't load the pixel fonts

function statRow(label, value, color) {
  const pct = Math.round(Math.max(0, Math.min(100, value)));
  return `
    <tr><td style="padding:6px 0;font:bold 14px ${FONT};color:${COLORS.ink}">${label} ${pct}</td></tr>
    <tr><td style="padding:0 0 8px">
      <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="border:3px solid ${COLORS.ink};background:#46445a">
        <tr><td style="height:14px;width:${pct}%;background:${color}"></td><td></td></tr>
      </table>
    </td></tr>`;
}

/**
 * Builds the "your pet is hungry" email. `stats` are the pet's live stats
 * (computeStats). Returns { subject, text, html, headers } for the mailer.
 */
export function reminderEmail({ pet, stats, unsubscribeToken }) {
  const starving = stats.condition === 'starving';
  const name = pet.name;
  const feedUrl = `${env.CLIENT_ORIGIN}/feed`;
  const unsubscribeUrl = `${env.PUBLIC_API_URL}/reminders/unsubscribe?token=${encodeURIComponent(unsubscribeToken)}`;

  const subject = starving ? `${name} is starving! Feed them before it's too late` : `${name} is hungry. Time for some code!`;
  const urgency = starving
    ? `${name} has run out of food and is losing health. If nobody feeds them, they'll be gone in about ${formatHours(stats.hoursUntilDeath)}.`
    : `${name}'s tummy is rumbling. They'll start starving in about ${formatHours(stats.hoursUntilStarving)}.`;

  const text = [
    subject,
    '',
    urgency,
    '',
    `Hunger ${Math.round(stats.hunger)} · Mood ${Math.round(stats.mood)} · Health ${Math.round(stats.health)}`,
    '',
    `Solve today's DSA question or push a commit to feed ${name}: ${feedUrl}`,
    '',
    `Don't want these emails? Unsubscribe: ${unsubscribeUrl}`,
  ].join('\n');

  const html = `<!doctype html>
<html><body style="margin:0;padding:24px 12px;background:${COLORS.paper}">
  <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="max-width:480px;margin:0 auto;background:${COLORS.panel};border:4px solid ${COLORS.ink}">
    <tr><td style="padding:20px 24px 4px;font:bold 22px ${FONT};color:${COLORS.ink}">DEV<span style="color:#5f7d3a">PET</span></td></tr>
    <tr><td style="padding:8px 24px;font:bold 20px ${FONT};color:${starving ? '#a33b3b' : COLORS.ink}">${escapeHtml(subject)}</td></tr>
    <tr><td style="padding:0 24px 12px;font:16px/1.5 ${FONT};color:${COLORS.ink}">${escapeHtml(urgency)}</td></tr>
    <tr><td style="padding:0 24px">
      <table role="presentation" width="100%" cellspacing="0" cellpadding="0">
        ${statRow('HUNGER', stats.hunger, COLORS.rose)}
        ${statRow('MOOD', stats.mood, COLORS.sky)}
        ${statRow('HEALTH', stats.health, COLORS.moss)}
      </table>
    </td></tr>
    <tr><td style="padding:16px 24px 24px" align="center">
      <a href="${escapeHtml(feedUrl)}" style="display:inline-block;padding:14px 22px;background:${COLORS.moss};border:3px solid ${COLORS.ink};font:bold 16px ${FONT};color:${COLORS.ink};text-decoration:none">FEED ${escapeHtml(name.toUpperCase())}</a>
    </td></tr>
  </table>
  <p style="max-width:480px;margin:16px auto 0;font:12px/1.5 ${FONT};color:#6b6a7a;text-align:center">
    You get at most one of these a day, only when your pet is hungry.
    <a href="${escapeHtml(unsubscribeUrl)}" style="color:#6b6a7a">Unsubscribe</a>
  </p>
</body></html>`;

  return {
    subject,
    text,
    html,
    // One-click unsubscribe (RFC 8058): Gmail and others show their own "Unsubscribe" button.
    headers: { 'List-Unsubscribe': `<${unsubscribeUrl}>`, 'List-Unsubscribe-Post': 'List-Unsubscribe=One-Click' },
  };
}
