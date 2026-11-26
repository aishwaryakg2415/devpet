import request from 'supertest';
import { beforeEach, describe, expect, it } from 'vitest';
import { createApp } from '../src/app.js';
import { DECAY } from '../src/config/petConfig.js';
import { Pet } from '../src/models/Pet.js';

const app = createApp();
const HOUR = 60 * 60 * 1000;
const hoursAgo = (h) => new Date(Date.now() - h * HOUR);

let agent;
beforeEach(async () => {
  agent = request.agent(app);
  await agent.post('/api/auth/register').send({ email: 'owner@example.com', password: 'password123' });
});

const adopt = (body = { name: 'Bitsy', species: 'dog' }) => agent.post('/api/pets').send(body);

describe('pets', () => {
  it('requires login', async () => {
    expect((await request(app).get('/api/pets/me')).status).toBe(401);
    expect((await request(app).post('/api/pets').send({ name: 'x', species: 'cat' })).status).toBe(401);
  });

  it('returns no pet before adoption', async () => {
    const res = await agent.get('/api/pets/me');
    expect(res.status).toBe(200);
    expect(res.body).toEqual({ pet: null, lastPet: null });
  });

  it('adopts a pet as an egg with starting stats', async () => {
    const res = await adopt({ name: '  Bitsy  ', species: 'owl' });
    expect(res.status).toBe(201);
    expect(res.body.pet).toMatchObject({
      name: 'Bitsy',
      species: 'owl',
      stage: 'egg',
      xp: 0,
      hunger: 80,
      mood: 80,
      health: 100,
      isAlive: true,
    });

    const me = await agent.get('/api/pets/me');
    expect(me.body.pet.id).toBe(res.body.pet.id);
  });

  it('allows only one living pet', async () => {
    await adopt();
    expect((await adopt({ name: 'Second', species: 'cat' })).status).toBe(409);
  });

  it('validates name and species', async () => {
    expect((await adopt({ name: '', species: 'cat' })).status).toBe(400);
    expect((await adopt({ name: 'A'.repeat(21), species: 'cat' })).status).toBe(400);
    expect((await adopt({ name: 'Rex', species: 'dragon' })).status).toBe(400);
  });

  it('computes decayed stats on read without changing the stored snapshot', async () => {
    const { body } = await adopt();
    await Pet.updateOne({ _id: body.pet.id }, { lastFedAt: hoursAgo(24) });

    const res = await agent.get('/api/pets/me');
    expect(res.body.pet.hunger).toBeCloseTo(80 - 24 * DECAY.HUNGER_PER_HOUR, 0);
    expect(res.body.pet.mood).toBeCloseTo(80 - 24 * DECAY.MOOD_PER_HOUR, 0);
    expect(res.body.pet.health).toBe(100);

    const stored = await Pet.findById(body.pet.id);
    expect(stored.hunger).toBe(80);
  });

  it('records the death when decay has killed the pet, and allows a new adoption', async () => {
    const { body } = await adopt();
    await Pet.updateOne({ _id: body.pet.id }, { lastFedAt: hoursAgo(24 * 30) });

    const res = await agent.get('/api/pets/me');
    expect(res.body.pet).toBeNull();
    expect(res.body.lastPet).toMatchObject({ id: body.pet.id, isAlive: false, health: 0 });

    const stored = await Pet.findById(body.pet.id);
    expect(stored.isAlive).toBe(false);
    expect(stored.diedAt).toBeInstanceOf(Date);

    expect((await adopt({ name: 'Phoenix', species: 'cat' })).status).toBe(201);
  });
});
