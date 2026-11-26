// Checkpoints, Task 3: continuing a run (state, waves, order of restoring, game over, used up).
// Review Focus 2 (continue twice) and 4 (odd states).
import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { CHECKPOINT } from '../../src/config.js';
import { createState, restoreState } from '../../src/state.js';
import { createWaves } from '../../src/world/waves.js';
import { restoreCheckpoint, takeCheckpoint } from '../../src/world/restore.js';
import { saveCheckpoint, loadCheckpoint } from '../../src/meta/checkpoint.js';
import { fakeScene, emitsOf } from '../helpers/fakeScene.js';

const snapshot = (over = {}) => ({
  version: 1, mapId: 'office', wave: 9, money: -500, lives: 1, kills: 77, warrantsEarned: 6, paidUpTo: 9,
  perks: ['overtime'], cheated: true, immortal: true, vibe: true, towers: [], cooldownsLeft: {}, ...over,
});

const memory = () => {
  const data = {};
  return { data, getItem: (k) => (k in data ? data[k] : null), setItem: (k, v) => { data[k] = String(v); }, removeItem: (k) => { delete data[k]; } };
};

describe('continuing a run', () => {
  let scene;
  let state;

  beforeEach(() => {
    scene = fakeScene();
    state = createState(scene);
  });

  afterEach(() => {
    delete globalThis.localStorage;
  });

  it('restoreState sets the run exactly, odd values included (negative money, agi, vibe, cheated)', () => {
    restoreState(state, snapshot());
    expect(state).toMatchObject({ wave: 9, money: -500, lives: 1, kills: 77, warrantsEarned: 6, cheated: true, immortal: true, vibe: true });
    expect(emitsOf(scene, 'money-changed')).toHaveLength(0); // no events from restoreState itself
  });

  it('waves.skipTo: after a checkpoint at wave 12, the next wave is 13 (and can be elite)', () => {
    const waves = createWaves(scene);
    waves.skipTo(12);
    scene.events.emit('next-wave', { elite: true });
    expect(state.wave).toBe(13);
    expect(state.elite).toBe(true);
  });

  it('restoreCheckpoint restores in the spec order, then tells HUD and shop', () => {
    const calls = [];
    scene.waves = { skipTo: (n) => calls.push(['waves.skipTo', n, state.money]) };
    scene.runProgress = { restore: (s) => calls.push(['runProgress.restore', s.perks]) };
    scene.people = { restore: (s) => calls.push(['people.restore', s.towers.length]) };
    restoreCheckpoint(scene, snapshot({ towers: [{ key: 'dev', col: 1, row: 1, spent: 100 }] }));
    expect(calls).toEqual([
      ['waves.skipTo', 9, -500], // state restored first
      ['runProgress.restore', ['overtime']],
      ['people.restore', 1],
    ]);
    expect(emitsOf(scene, 'money-changed').at(-1)).toEqual(['money-changed', -500]);
    expect(emitsOf(scene, 'lives-changed').at(-1)).toEqual(['lives-changed', 1]);
    expect(emitsOf(scene, 'wave-changed').at(-1)).toEqual(['wave-changed', 9]);
  });

  it('takeCheckpoint loads and deletes: continuing twice finds nothing the second time', () => {
    const s = memory();
    saveCheckpoint(s, snapshot());
    expect(takeCheckpoint(s)).toMatchObject({ wave: 9 });
    expect(takeCheckpoint(s)).toBeNull();
    expect(loadCheckpoint(s)).toBeNull();
  });

  it('game over tells whether a checkpoint is waiting', () => {
    const s = memory();
    globalThis.localStorage = s;
    saveCheckpoint(s, snapshot({ wave: 12 }));
    state.endGame();
    expect(emitsOf(scene, 'game-over')[0][1].checkpoint).toEqual({ wave: 12 });
  });

  it('game over without a checkpoint: checkpoint null', () => {
    globalThis.localStorage = memory();
    state.endGame();
    expect(emitsOf(scene, 'game-over')[0][1].checkpoint).toBeNull();
  });

  it('config sanity: the store key used by takeCheckpoint is the checkpoint key', () => {
    const s = memory();
    saveCheckpoint(s, snapshot());
    expect(Object.keys(s.data)).toEqual([CHECKPOINT.storageKey]);
  });
});
