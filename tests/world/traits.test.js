// Elite traits (A14): Urgent (fast), Escalated (armored), Duplicated (splitter). Review Focus 2.
import { describe, it, expect, beforeEach } from 'vitest';
import { TRAITS, ENEMIES, ELITE, FIXED_WAVES } from '../../src/config.js';
import { rollTraits } from '../../src/world/traits.js';
import { createState } from '../../src/state.js';
import { Enemy, spawnEnemy, updateEnemies } from '../../src/world/enemies.js';
import { createWaves } from '../../src/world/waves.js';
import { fakeScene, emitsOf } from '../helpers/fakeScene.js';

describe('rollTraits', () => {
  it('config', () => {
    expect(TRAITS).toEqual({
      fast: { name: 'Urgent', speed: 1.5, color: 0xff8800 },
      armored: { name: 'Escalated', damageTaken: 0.6, color: 0x66aaff },
      splitter: { name: 'Duplicated', spawn: 'bug', count: 2, color: 0x66ff66 },
    });
  });

  it('exactly round(share × non-boss count) traits; the boss never gets one', () => {
    const traits = rollTraits(['bug', 'bug', 'bug', 'bug', 'deadline'], 0.25, () => 0);
    expect(traits).toHaveLength(5);
    expect(traits.filter(Boolean)).toHaveLength(1);
    expect(traits[4]).toBeNull();
    expect(Object.keys(TRAITS)).toContain(traits.find(Boolean));
  });

  it('works for larger waves and any rng', () => {
    const types = Array(20).fill('ticket').concat(['deadline']);
    for (const r of [0, 0.3, 0.7, 0.999]) {
      const traits = rollTraits(types, 0.25, () => r);
      expect(traits.filter(Boolean)).toHaveLength(5);
      expect(traits.at(-1)).toBeNull();
    }
  });

  it('a wave of only bosses gets no traits', () => {
    expect(rollTraits(['deadline'], 0.25, () => 0)).toEqual([null]);
  });
});

describe('enemies with traits', () => {
  let scene;
  let state;

  beforeEach(() => {
    scene = fakeScene();
    state = createState(scene);
  });

  it('Escalated (armored) takes ×0.6 damage', () => {
    const e = new Enemy(scene, 'ticket', { trait: 'armored' });
    e.takeDamage(10);
    expect(e.hp).toBe(ENEMIES.ticket.hp - 6);
    expect(emitsOf(scene, 'enemy-hit')).toEqual([['enemy-hit', e, 6]]);
  });

  it('Urgent (fast) walks 1.5× as far', () => {
    const normal = new Enemy(scene, 'ticket', { route: 0 });
    const fast = new Enemy(scene, 'ticket', { route: 0, trait: 'fast' });
    normal.update(1000);
    fast.update(1000);
    expect(fast.progress).toBeCloseTo(normal.progress * 1.5);
  });

  it('a trait enemy gets a 2 px outline in its trait colour, removed with it', () => {
    const e = new Enemy(scene, 'bug', { trait: 'splitter' });
    expect(e.trait).toBe('splitter');
    expect(e.outline.calls).toContainEqual(['setStrokeStyle', 2, TRAITS.splitter.color]);
    e.update(500);
    expect(e.outline.x).toBeCloseTo(e.x);
    e.takeDamage(1e9);
    expect(e.outline.destroyed).toBe(true);
  });

  it('Duplicated killed mid-route: two bugs at its spot on its route, no trait, not elite-doubled', () => {
    const parent = spawnEnemy(scene, 'legacy', { route: 1, trait: 'splitter', hpMultiplier: 2 });
    parent.update(5000); // 200 px along route 1
    const { x, y, progress, segment } = parent;
    parent.takeDamage(1e9);
    const kids = state.enemies.filter((e) => e !== parent);
    expect(kids).toHaveLength(2);
    for (const kid of kids) {
      expect(kid).toMatchObject({ type: 'bug', route: 1, trait: null, segment, alive: true });
      expect(kid.progress).toBeCloseTo(progress);
      expect(kid.remaining).toBeCloseTo(scene.map.routeLengths[1] - progress);
      expect({ x: kid.x, y: kid.y }).toEqual({ x, y });
      expect(kid.maxHp).toBe(ENEMIES.bug.hp);
    }
  });

  it('Duplicated killed on the last tile before the bell: children start there and never before the route start', () => {
    const parent = spawnEnemy(scene, 'bug', { route: 0, trait: 'splitter' });
    const len = scene.map.routeLengths[0];
    parent.update(((len - 5) / ENEMIES.bug.speed) * 1000);
    expect(parent.alive).toBe(true);
    parent.takeDamage(1e9);
    const kids = state.enemies.filter((e) => e !== parent);
    expect(kids.every((k) => k.progress > len - 20 && k.remaining < 20 && k.remaining >= 0)).toBe(true);
    kids.forEach((k) => k.update(1000));
    expect(kids.every((k) => !k.alive)).toBe(true); // reached the bell
    expect(state.lives).toBe(8);
  });

  it('a Duplicated that reaches the bell spawns nothing', () => {
    const parent = spawnEnemy(scene, 'bug', { route: 0, trait: 'splitter' });
    parent.update(1e7);
    expect(state.enemies.filter((e) => e !== parent)).toHaveLength(0);
  });

  it('a wave is not cleared until the duplicated bugs are dead too', () => {
    const waves = createWaves(scene);
    scene.events.emit('next-wave');
    for (let i = 0; i < 100; i++) waves.update(0, 800);
    state.enemies.forEach((e, i) => { if (i === 0) { e.trait = 'splitter'; } });
    state.enemies.forEach((e) => e.takeDamage(1e9));
    updateEnemies(scene, 16);
    waves.update(0, 16);
    expect(state.enemies.filter((e) => e.alive)).toHaveLength(2);
    expect(emitsOf(scene, 'wave-cleared')).toHaveLength(0);
    state.enemies.forEach((e) => e.alive && e.takeDamage(1e9));
    updateEnemies(scene, 16);
    waves.update(0, 16);
    expect(emitsOf(scene, 'wave-cleared')).toHaveLength(1);
  });
});

describe('traits in waves', () => {
  let scene;
  let state;
  let waves;
  const spawnAll = () => { for (let i = 0; i < 500; i++) waves.update(0, 800); };
  const clearWave = (payload) => {
    scene.events.emit('next-wave', payload);
    spawnAll();
    state.enemies.forEach((e) => e.alive && e.remove());
    state.enemies = [];
    waves.update(0, 16);
  };

  beforeEach(() => {
    scene = fakeScene();
    state = createState(scene);
    waves = createWaves(scene);
    for (let n = 1; n <= FIXED_WAVES; n++) clearWave();
  });

  it('an elite wave: 25 % of the non-boss enemies get a trait, the boss none', () => {
    scene.rng = () => 0.42;
    scene.events.emit('next-wave', { elite: true });
    spawnAll();
    const nonBoss = state.enemies.filter((e) => !e.def.boss);
    expect(state.enemies.filter((e) => e.trait)).toHaveLength(Math.round(nonBoss.length * ELITE.traitShare));
    expect(state.enemies.filter((e) => e.def.boss).every((e) => e.trait === null)).toBe(true);
  });

  it('a normal wave has no traits', () => {
    scene.events.emit('next-wave', { elite: false });
    spawnAll();
    expect(state.enemies.every((e) => e.trait === null)).toBe(true);
  });
});
