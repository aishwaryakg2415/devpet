import { describe, expect, it } from 'vitest';
import { spriteCandidates } from '../sprites/spriteConfig.js';
import { activityText, timeAgo } from './activity.js';
import { evolutionText, formInfo } from './forms.js';
import { petMood } from './petMood.js';
import { rewardText, untilMidnight } from './problem.js';
import { formatHours, isNightTime } from './time.js';

describe('time', () => {
  it('formats countdowns compactly', () => {
    expect(formatHours(0.25)).toBe('15m');
    expect(formatHours(0.001)).toBe('1m');
    expect(formatHours(9.4)).toBe('9h');
    expect(formatHours(24)).toBe('1d');
    expect(formatHours(50)).toBe('2d 2h');
  });

  it('treats 22:00-06:59 local time as night', () => {
    const at = (h) => new Date(2026, 4, 10, h, 30);
    expect(isNightTime(at(22))).toBe(true);
    expect(isNightTime(at(3))).toBe(true);
    expect(isNightTime(at(7))).toBe(false);
    expect(isNightTime(at(21))).toBe(false);
  });
});

describe('petMood', () => {
  it('maps server conditions to how the pet looks', () => {
    expect(petMood('happy')).toMatchObject({ display: 'happy', effect: 'fx-hop' });
    expect(petMood('starving')).toMatchObject({ label: 'Starving', effect: 'fx-shiver fx-faded' });
  });

  it('puts calm pets to sleep at night, but not hungry ones', () => {
    expect(petMood('content', { night: true }).display).toBe('sleeping');
    expect(petMood('hungry', { night: true }).display).toBe('hungry');
  });

  it('falls back to content for unknown conditions', () => {
    expect(petMood('mystery').label).toBe('Content');
  });
});

describe('forms and evolution', () => {
  it('describes evolutions, with the form when there is one', () => {
    expect(evolutionText('Rex', { to: 'teen', form: null })).toBe('Rex evolved into a teen!');
    expect(evolutionText('Rex', { to: 'adult', form: 'night-owl' })).toBe('Rex evolved into an adult: Night Owl!');
    expect(evolutionText('Rex', null)).toBe('');
  });

  it('has display info for each form and none for plain adults', () => {
    expect(formInfo('debugger').label).toBe('Debugger');
    expect(formInfo(null)).toBeNull();
  });
});

describe('problem helpers', () => {
  it('lists every stat a reward adds', () => {
    expect(rewardText({ xp: 20, hunger: 40, mood: 25, health: 10 })).toBe('+20 XP · +40 hunger · +25 mood · +10 health');
  });

  it('counts down to local midnight', () => {
    expect(untilMidnight(new Date(2026, 4, 10, 22, 15))).toBe('1h 45m');
    expect(untilMidnight(new Date(2026, 4, 10, 23, 50))).toBe('10m');
  });
});

describe('live feed text', () => {
  const pet = { name: 'Bitsy', species: 'cat', stage: 'baby', form: null };

  it('describes each kind of event', () => {
    expect(activityText({ type: 'adopted', who: '@ada', pet, detail: {} })).toBe('@ada adopted Bitsy the cat.');
    expect(activityText({ type: 'joined', who: '@bo', pet, detail: { with: '@ada' } })).toBe('@bo is now co-raising Bitsy with @ada.');
    expect(activityText({ type: 'fed', who: '@ada', pet, detail: { source: 'github', commits: 1 } })).toBe(
      '@ada pushed 1 commit to feed Bitsy.',
    );
    expect(activityText({ type: 'fed', who: '@ada', pet, detail: { source: 'problem', correct: false } })).toMatch(/snack/);
    expect(activityText({ type: 'died', who: '@ada', pet, detail: { daysLived: 1 } })).toBe('Bitsy passed away after 1 day. RIP.');
  });

  it('says "just now" for brand-new events', () => {
    const now = new Date();
    expect(timeAgo(now.toISOString(), now)).toBe('just now');
    expect(timeAgo(new Date(now - 2 * 3_600_000).toISOString(), now)).toBe('2h ago');
  });
});

describe('spriteCandidates', () => {
  const keys = (...args) => spriteCandidates(...args).map((c) => c.key);

  it('tries form art, then stage art, state variants first', () => {
    expect(keys('dog', 'adult', 'sleeping', 'clean-coder')).toEqual([
      'dog/clean-coder-sleeping',
      'dog/clean-coder',
      'dog/adult-sleeping',
      'dog/adult',
    ]);
    expect(keys('cat', 'egg')).toEqual(['cat/egg']);
  });

  it('uses the default one-loop-per-second speed unless a sheet overrides it', () => {
    expect(spriteCandidates('dog', 'baby')[0]).toMatchObject({ src: '/sprites/dog/baby.png', fps: null });
  });
});
