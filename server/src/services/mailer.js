import { mkdir, writeFile } from 'node:fs/promises';
import path from 'node:path';
import nodemailer from 'nodemailer';
import { env } from '../config/env.js';

/**
 * Sends email through SMTP when SMTP_URL is set. Without it:
 *  - tests keep messages in memory (`testOutbox`) so they can be asserted on;
 *  - development saves each message as .eml + .html files in OUTBOX_DIR, so you
 *    can open exactly what would have been sent;
 *  - production refuses, rather than silently dropping reminders.
 */

export const testOutbox = [];

let transport = null;

function getTransport() {
  if (transport) return transport;
  if (env.MAIL.SMTP_URL) transport = nodemailer.createTransport(env.MAIL.SMTP_URL);
  else if (env.isTest) transport = nodemailer.createTransport({ jsonTransport: true });
  else if (!env.isProd) transport = nodemailer.createTransport({ streamTransport: true, buffer: true });
  else throw new Error('SMTP_URL must be set to send email in production');
  return transport;
}

export const mailConfigured = () => Boolean(env.MAIL.SMTP_URL) || !env.isProd;

async function saveToOutbox(message, raw) {
  const dir = path.resolve(env.MAIL.OUTBOX_DIR);
  await mkdir(dir, { recursive: true });
  const stamp = new Date().toISOString().replace(/[:.]/g, '-');
  const base = path.join(dir, `${stamp}-${message.to.replace(/[^a-z0-9]+/gi, '_')}`);
  await writeFile(`${base}.eml`, raw);
  await writeFile(`${base}.html`, message.html);
  return `${base}.html`;
}

/** Sends one message: { to, subject, text, html, headers? }. */
export async function sendMail(message) {
  const full = { from: env.MAIL.FROM, ...message };
  const info = await getTransport().sendMail(full);

  if (env.MAIL.SMTP_URL) return info;
  if (env.isTest) {
    testOutbox.push(full);
    return info;
  }
  const file = await saveToOutbox(full, info.message);
  console.log(`[mail] no SMTP_URL set; saved "${full.subject}" for ${full.to} to ${file}`);
  return info;
}
