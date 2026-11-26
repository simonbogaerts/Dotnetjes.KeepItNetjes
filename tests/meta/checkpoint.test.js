// Checkpoints, Task 1: the saved run snapshot. Review Focus 1 (round trip) and 5 (broken saves).
import { describe, it, expect } from 'vitest';
import { CHECKPOINT } from '../../src/config.js';
import {
  snapshotRun, saveCheckpoint, loadCheckpoint, clearCheckpoint, markPaid,
} from '../../src/meta/checkpoint.js';
import { fakeScene } from '../helpers/fakeScene.js';

const KEY = 'keepitnetjes.checkpoint';
const memory = (initial = {}) => {
  const data = { ...initial };
  return {
    data,
    getItem: (k) => (k in data ? data[k] : null),
    setItem: (k, v) => { data[k] = String(v); },
    removeItem: (k) => { delete data[k]; },
  };
};
const throwing = {
  getItem() { throw new Error('SecurityError'); },
  setItem() { throw new Error('QuotaExceededError'); },
  removeItem() { throw new Error('SecurityError'); },
};

const map = fakeScene().map;
// Two buildable floor cells and one path cell of the test map.
const cells = (() => {
  const out = { floor: [], path: null };
  for (let r = 0; r < map.rows; r++) for (let c = 0; c < map.cols; c++) {
    if (map.isBuildableCell(c, r) && out.floor.length < 3) out.floor.push([c, r]);
    if (!out.path && map.isRouteCell(c, r)) out.path = [c, r];
  }
  return out;
})();

const snap = (over = {}) => ({
  version: 1, mapId: map.id, wave: 12, money: 450, lives: 7, kills: 140, warrantsEarned: 12, paidUpTo: 12,
  perks: ['bonus', 'overtime'], cheated: false, immortal: false, vibe: false,
  towers: [
    { key: 'dev', col: cells.floor[0][0], row: cells.floor[0][1], spent: 100 },
    { key: 'tm', col: cells.floor[1][0], row: cells.floor[1][1], spent: 300 },
  ],
  cooldownsLeft: { sword: 3000 },
  ...over,
});

describe('checkpoint store', () => {
  it('config', () => {
    expect(CHECKPOINT).toEqual({ price: 100, storageKey: KEY });
  });

  it('save then load round-trips', () => {
    const s = memory();
    saveCheckpoint(s, snap());
    expect(JSON.parse(s.data[KEY]).wave).toBe(12);
    expect(loadCheckpoint(s, map)).toEqual(snap());
  });

  it('snapshotRun captures the run (towers, perks, cooldowns left, flags)', () => {
    const state = {
      wave: 5, money: 220, lives: 9, kills: 40, warrantsEarned: 5, paidUpTo: 5,
      perks: ['bonus'], cheated: false, immortal: false, vibe: undefined,
      abilityReadyAt: { sword: 5000, wine: 1000 },
      towers: [
        { key: 'dev', col: 3, row: 4, spent: 100, sprite: {}, stats: {} },
        { key: 'hr', col: 6, row: 4, spent: 150, sprite: {}, stats: {} },
      ],
    };
    const s = snapshotRun(state, 2000, 'office');
    expect(s).toEqual({
      version: 1, mapId: 'office', wave: 5, money: 220, lives: 9, kills: 40, warrantsEarned: 5, paidUpTo: 5,
      perks: ['bonus'], cheated: false, immortal: false, vibe: false,
      towers: [{ key: 'dev', col: 3, row: 4, spent: 100 }, { key: 'hr', col: 6, row: 4, spent: 150 }],
      cooldownsLeft: { sword: 3000 },
    });
    expect(s.perks).not.toBe(state.perks); // a copy
  });

  it('nothing saved, garbage, another version or blocked storage → no checkpoint', () => {
    expect(loadCheckpoint(memory())).toBeNull();
    expect(loadCheckpoint(null)).toBeNull();
    expect(loadCheckpoint(memory({ [KEY]: '{oops' }))).toBeNull();
    expect(loadCheckpoint(memory({ [KEY]: '42' }))).toBeNull();
    expect(loadCheckpoint(memory({ [KEY]: 'null' }))).toBeNull();
    expect(loadCheckpoint(memory({ [KEY]: JSON.stringify({ ...snap(), version: 2 }) }))).toBeNull();
    expect(loadCheckpoint(throwing)).toBeNull();
  });

  it('unknown people, people on the path and duplicate tiles are dropped', () => {
    const [c, r] = cells.floor[2];
    const bad = snap({
      towers: [
        ...snap().towers,
        { key: 'wizard', col: c, row: r, spent: 1 },
        { key: 'bm', col: cells.path[0], row: cells.path[1], spent: 200 },
        { key: 'ceo', col: snap().towers[0].col, row: snap().towers[0].row, spent: 500 }, // same tile as dev
      ],
    });
    const s = memory({ [KEY]: JSON.stringify(bad) });
    expect(loadCheckpoint(s, map).towers).toEqual(snap().towers);
    // Without a map only the key check applies (the tile can't be checked).
    expect(loadCheckpoint(s).towers.map((t) => t.key)).toEqual(['dev', 'tm', 'bm']);
  });

  it('clamps odd numbers but keeps negative money (after mercedes)', () => {
    const s = memory({ [KEY]: JSON.stringify(snap({ lives: 0, wave: -3, kills: -1, warrantsEarned: 'x', paidUpTo: null, money: -500 })) });
    expect(loadCheckpoint(s, map)).toMatchObject({ lives: 1, wave: 0, kills: 0, warrantsEarned: 0, paidUpTo: 0, money: -500 });
  });

  it('drops unknown perks and coerces flags and cooldowns', () => {
    const s = memory({ [KEY]: JSON.stringify(snap({ perks: ['bonus', 'nope'], immortal: 1, vibe: 'yes', cooldownsLeft: { sword: -5, laser: 100, coffee: 900 } })) });
    expect(loadCheckpoint(s, map)).toMatchObject({ perks: ['bonus'], immortal: true, vibe: true, cooldownsLeft: { coffee: 900 } });
  });

  it('clearCheckpoint removes it, and never throws', () => {
    const s = memory();
    saveCheckpoint(s, snap());
    clearCheckpoint(s);
    expect(loadCheckpoint(s)).toBeNull();
    expect(() => clearCheckpoint(throwing)).not.toThrow();
    expect(() => saveCheckpoint(throwing, snap())).not.toThrow();
    expect(() => clearCheckpoint(null)).not.toThrow();
  });

  it('markPaid moves paidUpTo and counts the warrants in the saved checkpoint', () => {
    const s = memory();
    saveCheckpoint(s, snap({ paidUpTo: 12, warrantsEarned: 5 }));
    markPaid(s, 14, 1);
    expect(loadCheckpoint(s)).toMatchObject({ paidUpTo: 14, warrantsEarned: 6 });
    markPaid(s, 13, 0); // an older wave never moves it back
    expect(loadCheckpoint(s).paidUpTo).toBe(14);
  });

  it('markPaid with nothing saved saves nothing', () => {
    const s = memory();
    markPaid(s, 14, 1);
    expect(s.data[KEY]).toBeUndefined();
  });
});
