// D6: warrants and perks during a run. Review Focus 3 (no warrants after a cheat; each wave once).
import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { ECONOMY, META } from '../../src/config.js';
import { createState } from '../../src/state.js';
import { createRunProgress } from '../../src/meta/run.js';
import { freshProgress } from '../../src/meta/progress.js';
import { fakeScene, emitsOf } from '../helpers/fakeScene.js';

describe('run progress', () => {
  let scene;
  let state;
  let storage;
  let offered;

  const saved = () => JSON.parse(storage[META.storageKey] ?? 'null');
  const clear = (n, elite = false) => scene.events.emit('wave-cleared', n, { elite });

  beforeEach(() => {
    storage = {};
    globalThis.localStorage = {
      getItem: (k) => (k in storage ? storage[k] : null),
      setItem: (k, v) => { storage[k] = String(v); },
    };
    scene = fakeScene();
    state = createState(scene);
    createRunProgress(scene);
    offered = null;
    scene.events.on('perk-offer', (ids) => { offered = ids; }); // C11's perk picker
  });

  afterEach(() => {
    delete globalThis.localStorage;
  });

  it('loads the saved progress at run start; perks start empty', () => {
    expect(state.progress).toEqual(freshProgress());
    expect(state.perks).toEqual([]);
  });

  it('a 5th wave cleared: +1 warrant, saved, warrants-earned [1, 1], a perk offer of 3, pending', () => {
    clear(5);
    expect(saved().warrants).toBe(1);
    expect(state.progress.warrants).toBe(1);
    expect(state.warrantsEarned).toBe(1);
    expect(emitsOf(scene, 'warrants-earned')).toEqual([['warrants-earned', 1, 1]]);
    expect(emitsOf(scene, 'perk-offer')).toHaveLength(1);
    expect(offered).toHaveLength(3);
    expect(state.perkPending).toBe(true);
  });

  it('an elite wave cleared: +4 warrants', () => {
    clear(5, true);
    expect(saved().warrants).toBe(4);
    expect(emitsOf(scene, 'warrants-earned')).toEqual([['warrants-earned', 4, 4]]);
  });

  it('warrants add up across waves; best wave is the max cleared', () => {
    clear(1);
    clear(2);
    expect(saved()).toMatchObject({ warrants: 2, bestWave: 2 });
    expect(state.bestWave).toBe(2);
  });

  it('a lower wave never lowers the saved best', () => {
    storage[META.storageKey] = JSON.stringify({ ...freshProgress(), bestWave: 9, warrants: 3 });
    scene = fakeScene();
    state = createState(scene);
    createRunProgress(scene);
    clear(2);
    expect(saved()).toMatchObject({ warrants: 4, bestWave: 9 });
  });

  it('after a cheat: no warrants added (a save for the bestiary is allowed), but still a perk offer', () => {
    state.cheated = true;
    clear(5);
    expect(saved()?.warrants ?? 0).toBe(0);
    expect(state.warrantsEarned).toBe(0);
    expect(emitsOf(scene, 'warrants-earned')).toHaveLength(0);
    expect(emitsOf(scene, 'perk-offer')).toHaveLength(1);
    expect(state.perkPending).toBe(true);
  });

  it('picking an offered perk: added, no longer pending, one perks-changed', () => {
    clear(5);
    const id = offered[1];
    scene.events.emit('perk-pick', id);
    expect(state.perks).toEqual([id]);
    expect(state.perkPending).toBe(false);
    expect(emitsOf(scene, 'perks-changed')).toEqual([['perks-changed', [id]]]);
  });

  it('a perk that was not offered, or a second pick, is ignored', () => {
    clear(5);
    const notOffered = ['coffee-machine', 'team-building', 'quarterly-targets', 'corner-office'].find((id) => !offered.includes(id));
    scene.events.emit('perk-pick', notOffered);
    expect(state.perks).toEqual([]);
    expect(state.perkPending).toBe(true);
    scene.events.emit('perk-pick', offered[0]);
    scene.events.emit('perk-pick', offered[1]);
    expect(state.perks).toEqual([offered[0]]);
    expect(emitsOf(scene, 'perks-changed')).toHaveLength(1);
  });

  it('perks stack when picked again in a later wave', () => {
    scene.rng = () => 0;
    clear(5);
    scene.events.emit('perk-pick', offered[0]);
    clear(10);
    scene.events.emit('perk-pick', offered[0]);
    expect(state.perks).toEqual([offered[0], offered[0]]);
  });

  it('Pizza Friday: +2 lives; Year-end bonus: +€150', () => {
    // rollPerks with a constant rng: the first offered perk is PERKS[floor(r × 10)].
    scene.rng = () => 0.65; // → pizza-friday
    clear(5);
    expect(offered[0]).toBe('pizza-friday');
    scene.events.emit('perk-pick', 'pizza-friday');
    expect(state.lives).toBe(ECONOMY.lives + 2);
    expect(emitsOf(scene, 'lives-changed').at(-1)).toEqual(['lives-changed', ECONOMY.lives + 2]);

    scene.rng = () => 0.75; // → bonus
    const money = state.money;
    clear(10);
    expect(offered[0]).toBe('bonus');
    scene.events.emit('perk-pick', 'bonus');
    expect(state.money).toBe(money + 150);
    expect(state.lives).toBe(ECONOMY.lives + 2);
  });

  it('without a perk picker on screen yet (C11), the run is not blocked', () => {
    const bare = fakeScene();
    const s = createState(bare);
    createRunProgress(bare); // nobody listens to perk-offer
    bare.events.emit('wave-cleared', 5, { elite: false });
    expect(s.perkPending).toBe(false);
    expect(s.progress.warrants).toBe(1);
  });

  it('perk only every 5th wave', () => {
    expect(META.perkEvery).toBe(5);
  });

  it('no offer and not pending on wave 4, but warrants still count', () => {
    clear(4);
    expect(emitsOf(scene, 'perk-offer')).toHaveLength(0);
    expect(state.perkPending).toBe(false);
    expect(saved().warrants).toBe(1);
  });

  it('offers on 5 and 10, not 6–9', () => {
    [5, 6, 7, 8, 9, 10].forEach((n) => { clear(n); if (offered) scene.events.emit('perk-pick', offered[0]); offered = null; });
    expect(emitsOf(scene, 'perk-offer')).toHaveLength(2);
  });

  it('no perk offer after the run is over', () => {
    state.endGame();
    clear(5);
    expect(emitsOf(scene, 'perk-offer')).toHaveLength(0);
    expect(state.perkPending).toBe(false);
  });
});

describe('bestiary saving (fixes-02)', () => {
  let scene;
  let state;
  let storage;
  const saved = () => JSON.parse(storage[META.storageKey] ?? 'null');
  const clear = (n) => scene.events.emit('wave-cleared', n, { elite: false });

  beforeEach(() => {
    storage = {};
    globalThis.localStorage = {
      getItem: (k) => (k in storage ? storage[k] : null),
      setItem: (k, v) => { storage[k] = String(v); },
    };
    scene = fakeScene();
    state = createState(scene);
    createRunProgress(scene);
  });

  afterEach(() => {
    delete globalThis.localStorage;
  });

  it('kills are saved on wave-cleared and game-over, never twice', () => {
    state.killsByType = { bug: 4 };
    clear(1);
    state.killsByType = { bug: 6, ticket: 1 };
    state.endGame();
    expect(saved().bestiary).toEqual({ bug: 6, ticket: 1 });
  });

  it('a cheated run still records kills', () => {
    state.cheated = true;
    state.killsByType = { bug: 2 };
    clear(1);
    expect(saved().bestiary).toEqual({ bug: 2 });
    expect(saved().warrants).toBe(0);
  });
});