// Checkpoints, Task 2: buying a checkpoint (button and `commit` cheat), restoring perks, and no warrants twice.
// Review Focus 3 (warrant farm).
import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { ECONOMY, META, CHECKPOINT } from '../../src/config.js';
import { createState } from '../../src/state.js';
import { createRunProgress } from '../../src/meta/run.js';
import { checkpointRefusal, saveCheckpoint, snapshotRun } from '../../src/meta/checkpoint.js';
import { fakeScene, emitsOf } from '../helpers/fakeScene.js';

describe('checkpoint rules', () => {
  const ok = { over: false, waveActive: false, perkPending: false, money: 100 };

  it('allowed between waves with enough money', () => {
    expect(checkpointRefusal(ok)).toBeNull();
  });

  it('reasons, in order: over, wave, perk, money', () => {
    expect(checkpointRefusal({ ...ok, over: true, waveActive: true, money: 0 })).toBe('over');
    expect(checkpointRefusal({ ...ok, waveActive: true, perkPending: true })).toBe('wave');
    expect(checkpointRefusal({ ...ok, perkPending: true, money: 0 })).toBe('perk');
    expect(checkpointRefusal({ ...ok, money: CHECKPOINT.price - 1 })).toBe('money');
  });

  it('a free checkpoint (commit) ignores only the money', () => {
    expect(checkpointRefusal({ ...ok, money: -500 }, { free: true })).toBeNull();
    expect(checkpointRefusal({ ...ok, waveActive: true }, { free: true })).toBe('wave');
  });
});

describe('buying a checkpoint during a run', () => {
  let scene;
  let state;
  let storage;
  let run;

  const savedCheckpoint = () => JSON.parse(storage[CHECKPOINT.storageKey] ?? 'null');
  const savedProgress = () => JSON.parse(storage[META.storageKey] ?? 'null');
  const clear = (n) => scene.events.emit('wave-cleared', n, { elite: false });

  beforeEach(() => {
    storage = {};
    globalThis.localStorage = {
      getItem: (k) => (k in storage ? storage[k] : null),
      setItem: (k, v) => { storage[k] = String(v); },
      removeItem: (k) => { delete storage[k]; },
    };
    scene = fakeScene();
    state = createState(scene);
    run = createRunProgress(scene);
    state.wave = 3;
  });

  afterEach(() => {
    delete globalThis.localStorage;
  });

  it('the button between waves: pays €100, saves the run, checkpoint-saved', () => {
    scene.events.emit('checkpoint-set');
    expect(state.money).toBe(ECONOMY.startMoney - CHECKPOINT.price);
    expect(savedCheckpoint()).toMatchObject({ wave: 3, money: ECONOMY.startMoney - CHECKPOINT.price, mapId: scene.map.id });
    expect(emitsOf(scene, 'checkpoint-saved')).toEqual([['checkpoint-saved', 3]]);
  });

  it('buying again replaces the checkpoint and costs again', () => {
    scene.events.emit('checkpoint-set');
    state.wave = 4;
    scene.events.emit('checkpoint-set');
    expect(state.money).toBe(ECONOMY.startMoney - 2 * CHECKPOINT.price);
    expect(savedCheckpoint()).toMatchObject({ wave: 4, money: ECONOMY.startMoney - 2 * CHECKPOINT.price });
  });

  for (const [why, setup] of [
    ['wave', (s) => { s.waveActive = true; }],
    ['perk', (s) => { s.perkPending = true; }],
    ['over', (s) => { s.over = true; }],
    ['money', (s) => { s.money = CHECKPOINT.price - 1; }],
  ]) {
    it(`refused (${why}): nothing paid, nothing saved, checkpoint-refused`, () => {
      setup(state);
      const money = state.money;
      scene.events.emit('checkpoint-set');
      expect(state.money).toBe(money);
      expect(savedCheckpoint()).toBeNull();
      expect(emitsOf(scene, 'checkpoint-refused')).toEqual([['checkpoint-refused', why]]);
    });
  }

  it('the commit cheat: a free checkpoint, saved as an AI-assisted run', () => {
    state.money = 40;
    scene.events.emit('cheat-activated', 'commit');
    expect(state.money).toBe(40);
    expect(savedCheckpoint()).toMatchObject({ wave: 3, money: 40, cheated: true });
    expect(emitsOf(scene, 'checkpoint-saved')).toEqual([['checkpoint-saved', 3]]);
  });

  it('commit during a wave: nothing saved, refused with "wave"', () => {
    state.waveActive = true;
    scene.events.emit('cheat-activated', 'commit');
    expect(savedCheckpoint()).toBeNull();
    expect(emitsOf(scene, 'checkpoint-refused')).toEqual([['checkpoint-refused', 'wave']]);
  });

  it('other cheats do not set a checkpoint', () => {
    scene.events.emit('cheat-activated', 'money');
    expect(savedCheckpoint()).toBeNull();
  });

  it('waves already paid this run pay no warrants again (no warrant farm)', () => {
    // Checkpoint at 12, died at 15, continued: the saved checkpoint carries paidUpTo 15 (markPaid).
    state.paidUpTo = 15;
    clear(13);
    clear(14);
    clear(15);
    expect(emitsOf(scene, 'warrants-earned')).toHaveLength(0);
    expect(savedProgress()).toBeNull();
    expect(state.paidUpTo).toBe(15);
    clear(16);
    expect(emitsOf(scene, 'warrants-earned')).toEqual([['warrants-earned', 1, 1]]);
    expect(state.paidUpTo).toBe(16);
  });

  it('a new run starts with nothing paid', () => {
    expect(state.paidUpTo).toBe(0);
    clear(1);
    expect(state.paidUpTo).toBe(1);
  });

  it('while a checkpoint is saved, every paid wave is recorded in it', () => {
    scene.events.emit('checkpoint-set'); // at wave 3
    clear(4);
    clear(5);
    expect(savedCheckpoint()).toMatchObject({ paidUpTo: 5, warrantsEarned: 2 });
  });

  it('restore: perks and paidUpTo back, without paying perk bonuses again', () => {
    const lives = state.lives;
    const money = state.money;
    run.restore({ ...snapshotRun(state, 0, scene.map.id), perks: ['pizza-friday', 'bonus'], paidUpTo: 7 });
    expect(state.perks).toEqual(['pizza-friday', 'bonus']);
    expect(state.lives).toBe(lives);
    expect(state.money).toBe(money);
    expect(state.paidUpTo).toBe(7);
    expect(emitsOf(scene, 'perks-changed')).toEqual([['perks-changed', ['pizza-friday', 'bonus']]]);
  });

  it('saveCheckpoint from Task 1 still works with the run progress (sanity)', () => {
    saveCheckpoint(globalThis.localStorage, snapshotRun(state, 0, 'office'));
    expect(savedCheckpoint().mapId).toBe('office');
  });
});
