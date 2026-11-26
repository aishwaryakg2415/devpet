import { createServer } from 'node:http';
import { io as connectClient } from 'socket.io-client';
import request from 'supertest';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { createApp } from '../src/app.js';
import { Activity } from '../src/models/Activity.js';
import { Pet } from '../src/models/Pet.js';
import { Problem } from '../src/models/Problem.js';
import { User } from '../src/models/User.js';
import { ACTIVITY_EVENT, attachSocket } from '../src/realtime/socket.js';
import { setBroadcaster } from '../src/services/activityService.js';
import { markDead } from '../src/services/petService.js';
import { seedProblems } from '../src/services/problemService.js';

const app = createApp();
const EMAIL = 'streamer@example.com';

let agent;
beforeEach(async () => {
  agent = request.agent(app);
  await agent.post('/api/auth/register').send({ email: EMAIL, password: 'password123', timezone: 'UTC' });
});

const feed = async () => (await request(app).get('/api/feed')).body.activities;

describe('activity feed', () => {
  it('records adoptions, publicly and without emails', async () => {
    await agent.post('/api/pets').send({ name: 'Bitsy', species: 'cat' });

    const res = await request(app).get('/api/feed');
    expect(res.status).toBe(200);
    expect(res.body.activities).toHaveLength(1);
    expect(res.body.activities[0]).toMatchObject({
      type: 'adopted',
      who: expect.stringMatching(/^coder-[0-9a-f]{4}$/),
      pet: { name: 'Bitsy', species: 'cat', stage: 'egg', form: null },
    });
    expect(JSON.stringify(res.body)).not.toMatch(/@example\.com/);
  });

  it('records a meal and the evolution it causes, newest first', async () => {
    await seedProblems();
    await agent.post('/api/pets').send({ name: 'Bitsy', species: 'cat' });
    await Pet.updateOne({ name: 'Bitsy' }, { xp: 25 });

    const { body } = await agent.get('/api/problems/today');
    const { correctIndex } = await Problem.findById(body.problem.id);
    await agent.post('/api/problems/today/answer').send({ problemId: body.problem.id, answerIndex: correctIndex });

    const [evolved, fed, adopted] = await feed();
    expect(evolved).toMatchObject({ type: 'evolved', detail: { from: 'egg', to: 'baby' }, pet: { stage: 'baby' } });
    expect(fed).toMatchObject({ type: 'fed', detail: { source: 'problem', correct: true } });
    expect(adopted.type).toBe('adopted');
  });

  it('records deaths with how long the pet lived', async () => {
    const user = await User.findOne({ email: EMAIL });
    const pet = await Pet.create({ owner: user._id, name: 'Gone', species: 'dog', createdAt: new Date(Date.now() - 5 * 86_400_000) });
    await markDead(pet);

    const [died] = await feed();
    expect(died).toMatchObject({ type: 'died', pet: { name: 'Gone' }, detail: { daysLived: 5 } });
  });

  it('never lets a feed failure break the action that triggered it', async () => {
    const original = Activity.create;
    Activity.create = () => Promise.reject(new Error('db hiccup'));
    try {
      const res = await agent.post('/api/pets').send({ name: 'Sturdy', species: 'owl' });
      expect(res.status).toBe(201);
    } finally {
      Activity.create = original;
    }
  });

  it('keeps events for 7 days only', async () => {
    const indexes = await Activity.collection.indexes();
    const ttl = indexes.find((i) => i.name === 'expire_after_7_days');
    expect(ttl.expireAfterSeconds).toBe(7 * 24 * 60 * 60);
  });
});

describe('live push over Socket.io', () => {
  let server;
  let client;

  beforeEach(async () => {
    server = createServer(app);
    attachSocket(server);
    await new Promise((resolve) => server.listen(0, resolve));
    client = connectClient(`http://localhost:${server.address().port}`, { transports: ['websocket'] });
    await new Promise((resolve, reject) => {
      client.on('connect', resolve);
      client.on('connect_error', reject);
    });
  });

  afterEach(async () => {
    client.close();
    setBroadcaster(null);
    await new Promise((resolve) => server.close(resolve));
  });

  it('pushes new events to connected viewers as they happen', async () => {
    const received = new Promise((resolve) => client.on(ACTIVITY_EVENT, resolve));
    await agent.post('/api/pets').send({ name: 'Live', species: 'dog' });

    const activity = await received;
    expect(activity).toMatchObject({ type: 'adopted', pet: { name: 'Live' }, id: expect.any(String), at: expect.any(String) });
  });
});
