import { describe, it, expect } from 'vitest';
import { buttonState, waveButtons, abilityButtonState, armGiveUp, checkpointButton } from '../../src/ui/shopState.js';
import { ABILITIES } from '../../src/config.js';
import { freshProgress } from '../../src/meta/progress.js';

describe('buttonState', () => {
  it('available', () => {
    expect(buttonState('dev', { money: 1500, towers: [] })).toBe('available');
  });

  it('too expensive', () => {
    expect(buttonState('ceo', { money: 100, towers: [] })).toBe('too-expensive');
  });

  it('limit reached', () => {
    expect(buttonState('ceo', { money: 9999, towers: [{ key: 'ceo' }] })).toBe('limit-reached');
  });
});

// Phase 3 (C10). Review Focus 1: the wave 4 → 5 transition and the locks.
describe('waveButtons', () => {
  const idle = { wave: 0, waveActive: false, perkPending: false, over: false };

  it('waves 1–4: one Next wave button', () => {
    expect(waveButtons({ ...idle, wave: 0 })).toEqual({ mode: 'single', enabled: true });
    expect(waveButtons({ ...idle, wave: 3 })).toEqual({ mode: 'single', enabled: true });
  });

  it('from wave 5: Normal / Elite choice', () => {
    expect(waveButtons({ ...idle, wave: 4 })).toEqual({ mode: 'choice', enabled: true });
    expect(waveButtons({ ...idle, wave: 11 }).mode).toBe('choice');
  });

  it('locked during a wave, during the perk pick and after the run', () => {
    expect(waveButtons({ ...idle, wave: 4, waveActive: true }).enabled).toBe(false);
    expect(waveButtons({ ...idle, wave: 4, perkPending: true }).enabled).toBe(false);
    expect(waveButtons({ ...idle, wave: 2, perkPending: true }).enabled).toBe(false);
    expect(waveButtons({ ...idle, over: true }).enabled).toBe(false);
  });
});

// Review Focus 3: an ability bar with nothing unlocked shows locks and costs, nothing usable.
describe('abilityButtonState', () => {
  const base = { money: 300, perks: [], abilityReadyAt: {}, progress: { abilities: {} } };
  const owned = { ...base, progress: { abilities: { sword: true, wine: true, coffee: true } } };

  it('locked: shows the warrant cost', () => {
    expect(abilityButtonState('sword', base, 0)).toEqual({ state: 'locked', label: '5 🎫', cooldownLeft: 0 });
    expect(abilityButtonState('coffee', base, 0).label).toBe('8 🎫');
  });

  it('ready: shows the price', () => {
    expect(abilityButtonState('sword', owned, 0)).toEqual({ state: 'ready', label: '€60', cooldownLeft: 0 });
  });

  it('on cooldown: the share of the cooldown still left', () => {
    const cd = ABILITIES.sword.cooldownMs;
    const s = { ...owned, abilityReadyAt: { sword: cd } };
    const r = abilityButtonState('sword', s, cd / 2);
    expect(r.state).toBe('cooldown');
    expect(r.cooldownLeft).toBeCloseTo(0.5);
    expect(r.label).toBe(`${Math.ceil(cd / 2000)}s`);
  });

  it('too little money', () => {
    expect(abilityButtonState('coffee', { ...owned, money: 79 }, 0)).toEqual({ state: 'money', label: '€80', cooldownLeft: 0 });
  });

  it('wine tasting makes the price cheaper', () => {
    expect(abilityButtonState('sword', { ...owned, perks: ['wine-tasting'] }, 0).label).toBe('€42');
  });
});

// Review Focus 4: Give up needs a second click within 3 s.
describe('armGiveUp', () => {
  it('first click arms', () => {
    expect(armGiveUp(null, 0)).toBe('arm');
  });

  it('a second click within 3 s confirms', () => {
    expect(armGiveUp(0, 2999)).toBe('confirm');
  });

  it('after 3 s it has to be armed again', () => {
    expect(armGiveUp(0, 3001)).toBe('arm');
  });
});

describe('buttonState with unlocks (fixes-02)', () => {
  it('shop: locked button state', () => {
    expect(buttonState('hr', { money: 999, towers: [], progress: freshProgress() })).toBe('locked');
  });

  it('Developer is never locked', () => {
    expect(buttonState('dev', { money: 999, towers: [], progress: freshProgress() })).toBe('available');
  });
});

// Checkpoints, Task 5: the 📍 button uses D's checkpointRefusal rule.
describe('checkpointButton', () => {
  const ok = { over: false, waveActive: false, perkPending: false, money: 100 };

  it('enabled between waves with €100', () => {
    expect(checkpointButton(ok)).toEqual({ enabled: true, reason: null });
  });

  it('reasons: wave, perk, over, money (€99)', () => {
    expect(checkpointButton({ ...ok, waveActive: true })).toEqual({ enabled: false, reason: 'wave' });
    expect(checkpointButton({ ...ok, perkPending: true })).toEqual({ enabled: false, reason: 'perk' });
    expect(checkpointButton({ ...ok, over: true })).toEqual({ enabled: false, reason: 'over' });
    expect(checkpointButton({ ...ok, money: 99 })).toEqual({ enabled: false, reason: 'money' });
  });
});
