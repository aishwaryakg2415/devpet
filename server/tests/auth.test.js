import request from 'supertest';
import { describe, expect, it } from 'vitest';
import { createApp } from '../src/app.js';

const app = createApp();
const creds = { email: 'Coder@Example.com', password: 'hunter2-hunter2' };

describe('auth', () => {
  it('registers a user, sets an httpOnly cookie and never returns the hash', async () => {
    const res = await request(app).post('/api/auth/register').send(creds);

    expect(res.status).toBe(201);
    expect(res.body.user).toMatchObject({ email: 'coder@example.com', currentStreak: 0, longestStreak: 0 });
    expect(res.body.user.passwordHash).toBeUndefined();
    expect(res.body.user.id).toBeTypeOf('string');

    const cookie = res.headers['set-cookie'][0];
    expect(cookie).toMatch(/^devpet_token=/);
    expect(cookie).toMatch(/HttpOnly/i);
    expect(cookie).toMatch(/SameSite=Lax/i);
  });

  it('rejects a duplicate email (case-insensitive)', async () => {
    await request(app).post('/api/auth/register').send(creds);
    const res = await request(app)
      .post('/api/auth/register')
      .send({ ...creds, email: 'coder@EXAMPLE.com' });
    expect(res.status).toBe(409);
  });

  it('validates email and password length', async () => {
    const res = await request(app).post('/api/auth/register').send({ email: 'nope', password: 'short' });
    expect(res.status).toBe(400);
    const fields = res.body.error.details.map((d) => d.field);
    expect(fields).toEqual(expect.arrayContaining(['email', 'password']));
  });

  it('logs in with correct credentials and rejects wrong ones with one generic message', async () => {
    await request(app).post('/api/auth/register').send(creds);

    const ok = await request(app).post('/api/auth/login').send(creds);
    expect(ok.status).toBe(200);
    expect(ok.headers['set-cookie'][0]).toMatch(/^devpet_token=/);

    const wrongPassword = await request(app).post('/api/auth/login').send({ ...creds, password: 'wrong-password' });
    const unknownEmail = await request(app).post('/api/auth/login').send({ ...creds, email: 'ghost@example.com' });
    expect(wrongPassword.status).toBe(401);
    expect(unknownEmail.status).toBe(401);
    expect(wrongPassword.body.error.message).toBe(unknownEmail.body.error.message);
  });

  it('/me works with the cookie, and logout clears it', async () => {
    const agent = request.agent(app);
    await agent.post('/api/auth/register').send(creds);

    const me = await agent.get('/api/auth/me');
    expect(me.status).toBe(200);
    expect(me.body.user.email).toBe('coder@example.com');

    const out = await agent.post('/api/auth/logout');
    expect(out.status).toBe(204);
    expect((await agent.get('/api/auth/me')).status).toBe(401);
  });

  it('rejects a forged token', async () => {
    const res = await request(app).get('/api/auth/me').set('Cookie', 'devpet_token=not.a.jwt');
    expect(res.status).toBe(401);
  });
});
