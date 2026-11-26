import request from 'supertest';
import { beforeEach, describe, expect, it } from 'vitest';
import { createApp } from '../src/app.js';
import { Pet } from '../src/models/Pet.js';
import { User } from '../src/models/User.js';
import { testOutbox } from '../src/services/mailer.js';
import { escapeHtml } from '../src/services/reminderEmail.js';
import { runReminders } from '../src/services/reminderService.js';
import { signUnsubscribeToken } from '../src/services/tokenService.js';

const app = createApp();
const HOUR = 3_600_000;
const NOON_UTC = new Date('2026-05-10T12:00:00Z');
const hoursBefore = (h, from = NOON_UTC) => new Date(from.getTime() - h * HOUR);

const makeUser = (email, fields = {}) => User.create({ email, passwordHash: 'x', timezone: 'UTC', ...fields });
// Fed 30h before noon: hunger 80 -> ~17, i.e. "hungry". 60h: hunger 0, "starving".
const makePet = (owner, fields = {}) =>
  Pet.create({ owner: owner._id, name: 'Biscuit', species: 'dog', lastFedAt: hoursBefore(30), ...fields });

beforeEach(() => {
  testOutbox.length = 0;
});

describe('hungry-pet reminders', () => {
  it('emails the owner and every keeper of a hungry pet, once a day', async () => {
    const owner = await makeUser('owner@example.com');
    const friend = await makeUser('friend@example.com');
    await makePet(owner, { keepers: [friend._id] });

    expect(await runReminders(NOON_UTC)).toEqual({ sent: 2, failed: 0 });
    expect(testOutbox.map((m) => m.to).sort()).toEqual(['friend@example.com', 'owner@example.com']);

    const [mail] = testOutbox;
    expect(mail.subject).toBe('Biscuit is hungry. Time for some code!');
    expect(mail.text).toContain('/feed');
    expect(mail.html).toContain('/api/reminders/unsubscribe?token=');
    expect(mail.headers['List-Unsubscribe-Post']).toBe('List-Unsubscribe=One-Click');

    // Later the same day: nothing new.
    expect(await runReminders(new Date(NOON_UTC.getTime() + 3 * HOUR))).toEqual({ sent: 0, failed: 0 });
  });

  it('sends again the next day if the pet is still hungry', async () => {
    const owner = await makeUser('owner@example.com');
    await makePet(owner);
    await runReminders(NOON_UTC);
    expect((await runReminders(new Date(NOON_UTC.getTime() + 24 * HOUR))).sent).toBe(1);
  });

  it('uses an urgent subject when the pet is starving', async () => {
    const owner = await makeUser('owner@example.com');
    await makePet(owner, { lastFedAt: hoursBefore(60) });
    await runReminders(NOON_UTC);
    expect(testOutbox[0].subject).toMatch(/^Biscuit is starving!/);
  });

  it('leaves well-fed pets, opted-out people and dead pets alone', async () => {
    const fed = await makeUser('fed@example.com');
    await makePet(fed, { lastFedAt: hoursBefore(1) });
    const optedOut = await makeUser('optout@example.com', { reminders: { enabled: false } });
    await makePet(optedOut);
    const mourner = await makeUser('mourner@example.com');
    await makePet(mourner, { isAlive: false, diedAt: hoursBefore(1) });

    expect(await runReminders(NOON_UTC)).toEqual({ sent: 0, failed: 0 });
  });

  it("only sends during the person's local daytime", async () => {
    // Noon UTC is 05:00 in Los Angeles: too early. It's 17:30 in India: fine.
    const sleeper = await makeUser('la@example.com', { timezone: 'America/Los_Angeles' });
    await makePet(sleeper);
    const awake = await makeUser('in@example.com', { timezone: 'Asia/Kolkata' });
    await makePet(awake, { name: 'Chai' });

    await runReminders(NOON_UTC);
    expect(testOutbox.map((m) => m.to)).toEqual(['in@example.com']);
  });

  it('escapes the pet name in the HTML (names are user input)', async () => {
    const owner = await makeUser('owner@example.com');
    await makePet(owner, { name: '<img src=x>' });
    await runReminders(NOON_UTC);

    expect(testOutbox[0].html).not.toContain('<img src=x>');
    expect(testOutbox[0].html).toContain(escapeHtml('<img src=x>'));
  });
});

describe('unsubscribing', () => {
  it('turns reminders off from the email link, without logging in', async () => {
    const user = await makeUser('owner@example.com');
    const res = await request(app).get('/api/reminders/unsubscribe').query({ token: signUnsubscribeToken(user._id) });
    expect(res.status).toBe(302);
    expect(res.headers.location).toMatch(/\/unsubscribed$/);
    expect((await User.findById(user._id)).reminders.enabled).toBe(false);
  });

  it('supports one-click unsubscribe from mail apps (POST)', async () => {
    const user = await makeUser('owner@example.com');
    const res = await request(app)
      .post('/api/reminders/unsubscribe')
      .query({ token: signUnsubscribeToken(user._id) })
      .type('form')
      .send('List-Unsubscribe=One-Click');
    expect(res.status).toBe(200);
    expect((await User.findById(user._id)).reminders.enabled).toBe(false);
  });

  it('rejects forged tokens and never accepts them as a login', async () => {
    const user = await makeUser('owner@example.com');
    const forged = `${user._id}.not-the-signature`;
    const res = await request(app).get('/api/reminders/unsubscribe').query({ token: forged });
    expect(res.headers.location).toMatch(/error=invalid/);
    expect((await User.findById(user._id)).reminders.enabled).toBe(true);
    expect((await request(app).post('/api/reminders/unsubscribe').query({ token: forged })).status).toBe(400);

    const asCookie = await request(app).get('/api/auth/me').set('Cookie', `devpet_token=${signUnsubscribeToken(user._id)}`);
    expect(asCookie.status).toBe(401);
  });
});

describe('reminder settings', () => {
  it('lets a logged-in user see and change the setting', async () => {
    const agent = request.agent(app);
    await agent.post('/api/auth/register').send({ email: 'me@example.com', password: 'password123' });

    expect((await agent.get('/api/reminders/settings')).body).toEqual({ enabled: true });
    expect((await agent.patch('/api/reminders/settings').send({ enabled: false })).body).toEqual({ enabled: false });
    expect((await agent.get('/api/reminders/settings')).body).toEqual({ enabled: false });
    expect((await agent.patch('/api/reminders/settings').send({ enabled: 'nope' })).status).toBe(400);
    expect((await request(app).get('/api/reminders/settings')).status).toBe(401);
  });
});
