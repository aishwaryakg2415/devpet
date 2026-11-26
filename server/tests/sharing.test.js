import request from 'supertest';
import { beforeEach, describe, expect, it } from 'vitest';
import { createApp } from '../src/app.js';
import { FEEDING, SHARING } from '../src/config/petConfig.js';
import { Pet } from '../src/models/Pet.js';
import { PetInvite } from '../src/models/PetInvite.js';
import { Problem } from '../src/models/Problem.js';
import { User } from '../src/models/User.js';
import { seedProblems } from '../src/services/problemService.js';

const app = createApp();

async function signUp(name) {
  const agent = request.agent(app);
  await agent.post('/api/auth/register').send({ email: `${name}@example.com`, password: 'password123', timezone: 'UTC' });
  return agent;
}

let owner;
let friend;
beforeEach(async () => {
  owner = await signUp('owner');
  friend = await signUp('friend');
  await owner.post('/api/pets').send({ name: 'Biscuit', species: 'dog' });
});

const inviteCode = async () => (await owner.post('/api/pets/me/invite')).body.code;
const join = (agent, code) => agent.post('/api/pets/join').send({ code });

describe('invites', () => {
  it('gives the owner a readable code that lasts 48 hours, reused until it expires', async () => {
    const res = await owner.post('/api/pets/me/invite');
    expect(res.status).toBe(201);
    expect(res.body.code).toMatch(new RegExp(`^[A-HJ-NP-Z2-9]{${SHARING.CODE_LENGTH}}$`));
    const hours = (new Date(res.body.expiresAt) - Date.now()) / 3_600_000;
    expect(hours).toBeGreaterThan(SHARING.INVITE_TTL_HOURS - 0.1);

    expect((await owner.post('/api/pets/me/invite')).body.code).toBe(res.body.code);
  });

  it('is owner-only and needs a living pet', async () => {
    expect((await friend.post('/api/pets/me/invite')).status).toBe(409); // no pet
    await join(friend, await inviteCode());
    expect((await friend.post('/api/pets/me/invite')).status).toBe(403); // keeper, not owner
  });
});

describe('joining a friend\'s pet', () => {
  it('makes both people see and feed the same pet', async () => {
    const code = await inviteCode();
    const res = await join(friend, code.toLowerCase().replace(/(.{4})/, '$1-')); // typed loosely
    expect(res.status).toBe(201);
    expect(res.body.pet.name).toBe('Biscuit');
    expect(res.body.pet.sharing.role).toBe('keeper');

    const mine = (await owner.get('/api/pets/me')).body.pet;
    expect(mine.id).toBe(res.body.pet.id);
    expect(mine.sharing).toMatchObject({ role: 'owner', maxKeepers: SHARING.MAX_KEEPERS });
    expect(mine.sharing.members.map((m) => m.role)).toEqual(['owner', 'keeper']);
    expect(mine.sharing.members[0]).toMatchObject({ you: true, name: expect.stringMatching(/^coder-/) });
    expect(JSON.stringify(mine.sharing)).not.toMatch(/@example\.com/);

    // The friend's daily answer feeds the shared pet.
    await seedProblems();
    const { body } = await friend.get('/api/problems/today');
    const { correctIndex } = await Problem.findById(body.problem.id);
    await friend.post('/api/problems/today/answer').send({ problemId: body.problem.id, answerIndex: correctIndex });
    expect((await owner.get('/api/pets/me')).body.pet.xp).toBe(FEEDING.PROBLEM_CORRECT.xp);
  });

  it('rejects unknown and expired codes', async () => {
    expect((await join(friend, 'ZZZZZZZZ')).status).toBe(404);
    const code = await inviteCode();
    await PetInvite.updateOne({ code }, { expiresAt: new Date(Date.now() - 1000) });
    expect((await join(friend, code)).status).toBe(404);
  });

  it('refuses people who already look after a pet', async () => {
    const code = await inviteCode();
    await friend.post('/api/pets').send({ name: 'Mine', species: 'cat' });
    const res = await join(friend, code);
    expect(res.status).toBe(409);
    expect(res.body.error.message).toMatch(/already have a living pet/i);

    expect((await join(owner, code)).status).toBe(409); // the owner can't join their own pet
  });

  it(`caps a pet at ${SHARING.MAX_KEEPERS} friends`, async () => {
    const code = await inviteCode();
    for (let i = 0; i < SHARING.MAX_KEEPERS; i += 1) {
      expect((await join(await signUp(`f${i}`), code)).status).toBe(201);
    }
    expect((await join(friend, code)).status).toBe(409);
    expect((await owner.post('/api/pets/me/invite')).status).toBe(409);
  });

  it('stops a keeper adopting a second pet while sharing one', async () => {
    await join(friend, await inviteCode());
    expect((await friend.post('/api/pets').send({ name: 'Extra', species: 'owl' })).status).toBe(409);
  });

  it('is enforced by the database too: nobody keeps two living pets', async () => {
    const friendUser = await User.findOne({ email: 'friend@example.com' });
    const other = await User.create({ email: 'other@example.com', passwordHash: 'x' });
    await Pet.create({ owner: other._id, name: 'A', species: 'cat', keepers: [friendUser._id] });
    await expect(
      Pet.create({ owner: (await User.findOne({ email: 'owner@example.com' }))._id, name: 'B', species: 'dog', keepers: [friendUser._id], isAlive: false }),
    ).resolves.toBeTruthy(); // dead pets don't count
    const third = await User.create({ email: 'third@example.com', passwordHash: 'x' });
    await expect(Pet.create({ owner: third._id, name: 'C', species: 'owl', keepers: [friendUser._id] })).rejects.toMatchObject({ code: 11000 });
  });
});

describe('leaving and removing', () => {
  it('lets a keeper leave and adopt their own pet', async () => {
    await join(friend, await inviteCode());
    expect((await friend.post('/api/pets/me/leave')).status).toBe(204);
    expect((await friend.get('/api/pets/me')).body.pet).toBeNull();
    expect((await friend.post('/api/pets').send({ name: 'Solo', species: 'cat' })).status).toBe(201);
  });

  it("doesn't let an owner 'leave' their own pet", async () => {
    expect((await owner.post('/api/pets/me/leave')).status).toBe(409);
  });

  it('lets the owner remove a keeper', async () => {
    await join(friend, await inviteCode());
    const keeper = (await owner.get('/api/pets/me')).body.pet.sharing.members.find((m) => m.role === 'keeper');

    expect((await friend.delete(`/api/pets/me/keepers/${keeper.id}`)).status).toBe(403);
    const res = await owner.delete(`/api/pets/me/keepers/${keeper.id}`);
    expect(res.status).toBe(200);
    expect(res.body.pet.sharing.members).toHaveLength(1);
    expect((await friend.get('/api/pets/me')).body.pet).toBeNull();
    expect((await owner.delete(`/api/pets/me/keepers/${keeper.id}`)).status).toBe(404);
  });
});

describe('shared pets on public pages', () => {
  it('shows joining in the live feed and the shared pet on the leaderboard', async () => {
    await join(friend, await inviteCode());
    const [joined] = (await request(app).get('/api/feed')).body.activities;
    expect(joined).toMatchObject({ type: 'joined', pet: { name: 'Biscuit' }, detail: { with: expect.stringMatching(/^coder-/) } });

    await User.updateOne({ email: 'friend@example.com' }, { longestStreak: 3, currentStreak: 1 });
    const { leaders } = (await request(app).get('/api/leaderboard')).body;
    expect(leaders[0].pet).toMatchObject({ name: 'Biscuit' });
  });
});
