// D5: the saved meta progress (warrants, stat levels, unlocked abilities, best wave).
// Review Focus 1 (garbage / old / blocked storage) and 2 (buying with exactly enough, at max).
import { describe, it, expect } from 'vitest';
import { META, ABILITIES } from '../../src/config.js';
import {
  freshProgress, loadProgress, saveProgress, levelCost, buyLevel, unlockAbility, addWarrants, unlockEverything,
  isPersonUnlocked, unlockPerson, buyDiscount, hirePrice, addKills, advanceMap,
} from '../../src/meta/progress.js';

const KEY = 'keepitnetjes.progress';
const memory = (initial = {}) => {
  const data = { ...initial };
  return { data, getItem: (k) => (k in data ? data[k] : null), setItem: (k, v) => { data[k] = String(v); } };
};
const throwing = { getItem() { throw new Error('SecurityError'); }, setItem() { throw new Error('QuotaExceededError'); } };

describe('progress store', () => {
  it('config', () => {
    expect(META).toEqual({
      storageKey: KEY, levelCosts: [2, 4, 6], maxLevel: 3, warrantsPerWave: 1, perkEvery: 5,
      unlocks: META.unlocks, discount: META.discount, // checked in their own describe below
      roleStats: { dev: ['speed', 'range', 'damage'], hr: ['speed', 'range', 'damage'], bm: ['speed', 'range', 'damage'], tm: ['range', 'buff'], ceo: ['speed', 'range', 'damage'] },
    });
    expect(Object.fromEntries(Object.entries(ABILITIES).map(([id, a]) => [id, a.unlock]))).toEqual({ sword: 5, wine: 5, coffee: 8 });
  });

  it('splash levels are refunded on load', () => {
    const saved = { ...freshProgress(), warrants: 1, levels: { dev: { splash: 2, range: 1 }, bm: { splash: 3 } } };
    const p = loadProgress(memory({ [KEY]: JSON.stringify(saved) }));
    expect(p.warrants).toBe(1 + 6 + 12);
    expect(p.levels).toEqual({ dev: { range: 1 } });
  });

  it('refund is not paid twice', () => {
    const once = loadProgress(memory({ [KEY]: JSON.stringify({ ...freshProgress(), levels: { ceo: { splash: 1 } } }) }));
    expect(loadProgress(memory({ [KEY]: JSON.stringify(once) })).warrants).toBe(2);
  });

  it('fresh progress shape', () => {
    expect(freshProgress()).toEqual({ version: 1, warrants: 0, levels: {}, abilities: {}, people: {}, discount: 0, bestiary: {}, bestWave: 0, nextMap: 0 });
  });

  it('empty storage, no storage → fresh', () => {
    expect(loadProgress(memory())).toEqual(freshProgress());
    expect(loadProgress(null)).toEqual(freshProgress());
  });

  it('garbage JSON, a non-object, or another version → fresh', () => {
    expect(loadProgress(memory({ [KEY]: '{oops' }))).toEqual(freshProgress());
    expect(loadProgress(memory({ [KEY]: '42' }))).toEqual(freshProgress());
    expect(loadProgress(memory({ [KEY]: 'null' }))).toEqual(freshProgress());
    expect(loadProgress(memory({ [KEY]: JSON.stringify({ version: 99, warrants: 50 }) }))).toEqual(freshProgress());
  });

  it('unknown or garbage fields fall back to defaults; valid ones are kept', () => {
    const saved = {
      version: 1, warrants: -5, bestWave: 'x', extra: true,
      levels: { dev: { range: 2, damage: 9, laser: 3 }, ghost: { speed: 1 }, tm: 'no' },
      abilities: { sword: true, wine: 'yes', nuke: true },
    };
    expect(loadProgress(memory({ [KEY]: JSON.stringify(saved) }))).toEqual({
      version: 1, warrants: 0, bestWave: 0, levels: { dev: { range: 2, damage: 3 } }, abilities: { sword: true },
      people: {}, discount: 0, bestiary: {}, nextMap: 0,
    });
  });

  it('throwing storage → fresh, and saving does not throw', () => {
    expect(loadProgress(throwing)).toEqual(freshProgress());
    expect(() => saveProgress(throwing, freshProgress())).not.toThrow();
    expect(() => saveProgress(null, freshProgress())).not.toThrow();
  });

  it('save then load round-trips', () => {
    const s = memory();
    const p = { ...freshProgress(), warrants: 12, bestWave: 9, levels: { hr: { range: 1 } }, abilities: { coffee: true } };
    saveProgress(s, p);
    expect(JSON.parse(s.data[KEY])).toEqual(p);
    expect(loadProgress(s)).toEqual(p);
  });

  it('the old round-2 best wave is copied in when there is no progress yet', () => {
    expect(loadProgress(memory({ 'keepitnetjes.bestWave': '7' })).bestWave).toBe(7);
    const s = memory({ 'keepitnetjes.bestWave': '7', [KEY]: JSON.stringify({ ...freshProgress(), bestWave: 3 }) });
    expect(loadProgress(s).bestWave).toBe(3); // existing progress wins
  });

  it('level costs 2 / 4 / 6, none at max', () => {
    expect([0, 1, 2, 3].map(levelCost)).toEqual([2, 4, 6, null]);
  });

  it('buyLevel with exactly enough warrants, then too few, at max, unknown stat', () => {
    const p0 = { ...freshProgress(), warrants: 2 };
    const r1 = buyLevel(p0, 'dev', 'range');
    expect(r1).toMatchObject({ ok: true, reason: null });
    expect(r1.progress.levels.dev.range).toBe(1);
    expect(r1.progress.warrants).toBe(0);
    expect(p0).toEqual({ ...freshProgress(), warrants: 2 }); // immutable
    expect(buyLevel(r1.progress, 'dev', 'range')).toMatchObject({ ok: false, reason: 'warrants', progress: r1.progress });
    const maxed = { ...freshProgress(), warrants: 99, levels: { dev: { range: 3 } } };
    expect(buyLevel(maxed, 'dev', 'range')).toMatchObject({ ok: false, reason: 'max' });
    expect(buyLevel(maxed, 'tm', 'splash')).toMatchObject({ ok: false, reason: 'stat' });
    expect(buyLevel(maxed, 'nobody', 'range')).toMatchObject({ ok: false, reason: 'stat' });
  });

  it('unlockAbility: coffee costs 8; 7 is too few; a second unlock is refused', () => {
    expect(unlockAbility({ ...freshProgress(), warrants: 7 }, 'coffee')).toMatchObject({ ok: false, reason: 'warrants' });
    const r = unlockAbility({ ...freshProgress(), warrants: 8 }, 'coffee');
    expect(r).toMatchObject({ ok: true, reason: null });
    expect(r.progress).toMatchObject({ warrants: 0, abilities: { coffee: true } });
    expect(unlockAbility({ ...r.progress, warrants: 50 }, 'coffee')).toMatchObject({ ok: false, reason: 'owned' });
  });

  it('addWarrants never goes negative', () => {
    expect(addWarrants(freshProgress(), 4).warrants).toBe(4);
    expect(addWarrants({ ...freshProgress(), warrants: 2 }, -5).warrants).toBe(0);
  });

  it('unlockEverything: all abilities, every stat at max, +99 warrants', () => {
    const p = unlockEverything({ ...freshProgress(), warrants: 1 });
    expect(p.warrants).toBe(100);
    expect(p.abilities).toEqual({ sword: true, wine: true, coffee: true });
    for (const [role, stats] of Object.entries(META.roleStats)) {
      for (const stat of stats) expect(p.levels[role][stat]).toBe(3);
    }
  });
});

// Maps go in order per run: Pizza Hut, garage, office, then Pizza Hut again (remembered like warrants).
describe('map order (nextMap)', () => {
  it('a fresh start begins at the first map', () => {
    expect(freshProgress().nextMap).toBe(0);
  });

  it('advanceMap moves to the next map and loops after the last', () => {
    let p = freshProgress();
    const seen = [];
    for (let i = 0; i < 4; i++) {
      seen.push(p.nextMap);
      p = advanceMap(p);
    }
    expect(seen).toEqual([0, 1, 2, 0]);
  });

  it('nextMap survives save + load; garbage becomes 0', () => {
    const store = memory();
    saveProgress(store, { ...freshProgress(), nextMap: 2 });
    expect(loadProgress(store).nextMap).toBe(2);
    expect(loadProgress(memory({ [KEY]: JSON.stringify({ version: 1, nextMap: -3 }) })).nextMap).toBe(0);
    expect(loadProgress(memory({ [KEY]: JSON.stringify({ version: 1, nextMap: 7 }) })).nextMap).toBe(0);
  });

  it('old saves without nextMap start at the first map', () => {
    expect(loadProgress(memory({ [KEY]: JSON.stringify({ version: 1, warrants: 5 }) })).nextMap).toBe(0);
  });
});

describe('person unlocks and hiring discount', () => {
  it('config', () => {
    expect(META.unlocks).toEqual({ hr: { cost: 3, needs: [] }, bm: { cost: 4, needs: [] }, tm: { cost: 6, needs: ['hr', 'bm'] }, ceo: { cost: 10, needs: ['hr', 'bm', 'tm'] } });
    expect(META.discount).toEqual({ costs: [2, 4, 6], perLevel: 0.1 });
  });

  it('fresh: only Developers (and Light)', () => {
    const p = freshProgress();
    expect(['dev', 'light', 'hr', 'bm', 'tm', 'ceo'].map((k) => isPersonUnlocked(p, k))).toEqual([true, true, false, false, false, false]);
  });

  it('no progress loaded: everyone is hireable', () => {
    expect(['hr', 'ceo'].map((k) => isPersonUnlocked(null, k))).toEqual([true, true]);
  });

  it('unlock order: TM needs HR and BM, CEO needs TM', () => {
    let p = { ...freshProgress(), warrants: 30 };
    expect(unlockPerson(p, 'tm')).toMatchObject({ ok: false, reason: 'needs' });
    p = unlockPerson(unlockPerson(p, 'hr').progress, 'bm').progress;
    expect(unlockPerson(p, 'ceo')).toMatchObject({ ok: false, reason: 'needs' });
    p = unlockPerson(p, 'tm').progress;
    p = unlockPerson(p, 'ceo').progress;
    expect(p.warrants).toBe(30 - 3 - 4 - 6 - 10);
    expect(unlockPerson(p, 'ceo')).toMatchObject({ ok: false, reason: 'owned' });
    expect(unlockPerson(p, 'dev')).toMatchObject({ ok: false, reason: 'owned' });
  });

  it('not enough warrants', () => {
    expect(unlockPerson({ ...freshProgress(), warrants: 2 }, 'hr')).toMatchObject({ ok: false, reason: 'warrants' });
  });

  it('unlocking is immutable', () => {
    const p = { ...freshProgress(), warrants: 5 };
    unlockPerson(p, 'hr');
    expect(p).toMatchObject({ warrants: 5, people: {} });
  });

  it('discount: 2/4/6 warrants, then max; prices drop 10 % per level', () => {
    let p = { ...freshProgress(), warrants: 12 };
    for (let i = 0; i < 3; i++) p = buyDiscount(p).progress;
    expect(p).toMatchObject({ warrants: 0, discount: 3 });
    expect(buyDiscount(p)).toMatchObject({ ok: false, reason: 'max' });
    expect([hirePrice('dev', p), hirePrice('ceo', p), hirePrice('bm', p), hirePrice('dev', null)]).toEqual([70, 350, 140, 100]);
  });

  it('discount: not enough warrants', () => {
    expect(buyDiscount({ ...freshProgress(), warrants: 1 })).toMatchObject({ ok: false, reason: 'warrants' });
  });

  it('garbage people / discount are cleaned', () => {
    const raw = { ...freshProgress(), people: { ceo: 'yes', boss: true, hr: true }, discount: 99 };
    expect(loadProgress(memory({ [KEY]: JSON.stringify(raw) }))).toMatchObject({ people: { hr: true }, discount: 3 });
  });

  it('an old save without people / discount loads with defaults', () => {
    const old = { version: 1, warrants: 4, levels: {}, abilities: {}, bestWave: 3 };
    expect(loadProgress(memory({ [KEY]: JSON.stringify(old) }))).toEqual({ ...freshProgress(), warrants: 4, bestWave: 3 });
  });

  it('jailbreak unlocks every person and maxes the discount', () => {
    const p = unlockEverything(freshProgress());
    expect(p.people).toEqual({ hr: true, bm: true, tm: true, ceo: true });
    expect(p.discount).toBe(3);
  });
});

describe('bestiary (fixes-02)', () => {
  it('addKills adds per type', () => {
    expect(addKills({ ...freshProgress(), bestiary: { bug: 2 } }, { bug: 3, legacy: 1 }).bestiary).toEqual({ bug: 5, legacy: 1 });
  });

  it('addKills is immutable', () => {
    const p = { ...freshProgress(), bestiary: { bug: 2 } };
    addKills(p, { bug: 3 });
    expect(p.bestiary).toEqual({ bug: 2 });
  });

  it('garbage bestiary is cleaned', () => {
    const raw = { ...freshProgress(), bestiary: { bug: -1, boss: 4, ticket: 2.5, legacy: 3 } };
    expect(loadProgress(memory({ [KEY]: JSON.stringify(raw) })).bestiary).toEqual({ legacy: 3 });
  });
});