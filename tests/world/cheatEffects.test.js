import { describe, it, expect, beforeEach } from 'vitest';
import { ECONOMY, CHEATS_A, ENEMIES } from '../../src/config.js';
import { createState } from '../../src/state.js';
import { spawnEnemy, updateEnemies } from '../../src/world/enemies.js';
import { createWaves } from '../../src/world/waves.js';
import { createCheatEffects } from '../../src/world/cheatEffects.js';
import { fakeScene, emitsOf } from '../helpers/fakeScene.js';

describe('cheat effects', () => {
  let scene;
  let state;
  let cheats;
  const cheat = (id) => scene.events.emit('cheat-activated', id);
  // Run the cheat effects until the car (if any) is done.
  const drive = () => {
    for (let i = 0; i < 2000; i++) cheats.update(16);
  };

  beforeEach(() => {
    scene = fakeScene();
    state = createState(scene);
    cheats = createCheatEffects(scene);
  });

  it('config has the cheat numbers', () => {
    expect(CHEATS_A).toEqual({ moneyBonus: 10000, fakeBugs: 10, rateLimitFactor: 0.5, rateLimitMs: 10000, mercedesDebt: 500, carSpeed: 600, carHitRadius: 24 });
  });

  it('any cheat marks the run as AI-assisted (also B\'s vibe)', () => {
    cheat('vibe');
    expect(state.cheated).toBe(true);
  });

  it('cheats are ignored after game over', () => {
    state.endGame(false);
    cheat('money');
    expect(state.money).toBe(ECONOMY.startMoney);
    expect(state.cheated).toBe(false);
  });

  it('money: +€10,000', () => {
    cheat('money');
    expect(state.money).toBe(ECONOMY.startMoney + 10000);
  });

  it('clear: every enemy removed, no reward, no lives lost, no kill events', () => {
    const bugs = [spawnEnemy(scene, 'bug'), spawnEnemy(scene, 'bug'), spawnEnemy(scene, 'bug')];
    cheat('clear');
    expect(bugs.every((b) => !b.alive)).toBe(true);
    expect(state.money).toBe(ECONOMY.startMoney);
    expect(state.lives).toBe(ECONOMY.lives);
    expect(emitsOf(scene, 'enemy-killed')).toHaveLength(0);
  });

  it('clear mid-wave: the wave still ends with wave-cleared (Next wave comes back)', () => {
    const waves = createWaves(scene);
    scene.events.emit('next-wave');
    for (let i = 0; i < 100; i++) waves.update(0, 800); // whole wave spawned
    cheat('clear');
    updateEnemies(scene, 16);
    waves.update(0, 16);
    expect(emitsOf(scene, 'wave-cleared')).toEqual([['wave-cleared', 1, { elite: false }]]);
    expect(state.lives).toBe(ECONOMY.lives);
  });

  it('ratelimit: every enemy on screen slowed ×0.5 for 10 s of game time', () => {
    const bugs = [spawnEnemy(scene, 'bug'), spawnEnemy(scene, 'ticket')];
    scene.gameTime = 500;
    cheat('ratelimit');
    expect(bugs.map((b) => b.slowFactor)).toEqual([0.5, 0.5]);
    expect(bugs.map((b) => b.slowUntil)).toEqual([10500, 10500]);
  });

  it('agi: immortal', () => {
    cheat('agi');
    expect(state.immortal).toBe(true);
  });

  it('mercedes: money becomes −€500', () => {
    cheat('mercedes');
    expect(state.money).toBe(-500);
  });

  it('mercedes when already in debt: a further −€500', () => {
    state.setMoney(-100);
    cheat('mercedes');
    expect(state.money).toBe(-600);
  });

  it('mercedes: cars wipe every enemy on every route, no reward, one crash per route at the bell', () => {
    const atStart = spawnEnemy(scene, 'bug');
    const further = spawnEnemy(scene, 'legacy');
    further.update(3000); // walk it some way down the path
    const boss = spawnEnemy(scene, 'deadline');
    boss.update(6000);
    cheat('mercedes');
    drive();
    expect([atStart, further, boss].every((e) => !e.alive)).toBe(true);
    expect(state.money).toBe(-500); // no rewards on top
    expect(state.lives).toBe(1); // phase 3: the crash costs all lives but one
    const end = scene.map.routes[0].at(-1);
    const crashes = emitsOf(scene, 'mercedes-crash');
    expect(crashes).toHaveLength(scene.map.routes.length);
    expect(crashes.every(([, at]) => at.x === end.x && at.y === end.y)).toBe(true);
  });

  it('mercedes twice: a car per route each time', () => {
    cheat('mercedes');
    cheat('mercedes');
    drive();
    expect(emitsOf(scene, 'mercedes-crash')).toHaveLength(2 * scene.map.routes.length);
  });

  it('mercedes: the car sprite is removed after the crash', () => {
    const made = [];
    const rect = scene.add.rectangle;
    scene.add.rectangle = (...args) => { const o = rect(...args); made.push(o); return o; };
    cheat('mercedes');
    drive();
    expect(made.length).toBeGreaterThan(0);
    expect(made.every((o) => o.destroyed)).toBe(true);
  });

  it('hallucinate: 10 fake bugs, one per spawn interval', () => {
    cheat('hallucinate');
    cheats.update(0);
    expect(state.enemies).toHaveLength(1);
    for (let i = 0; i < 9; i++) cheats.update(800);
    expect(state.enemies).toHaveLength(10);
    expect(state.enemies.every((e) => e.fake)).toBe(true);
    for (let i = 0; i < 5; i++) cheats.update(800);
    expect(state.enemies).toHaveLength(10);
  });

  // ── Phase 3 (A15) ──
  it('mercedes takes all lives but one (lives-changed 1), money −€500, no game over', () => {
    cheat('mercedes');
    expect(state.lives).toBe(1);
    expect(emitsOf(scene, 'lives-changed')).toEqual([['lives-changed', 1]]);
    expect(state.money).toBe(-500);
    expect(emitsOf(scene, 'game-over')).toHaveLength(0);
  });

  it('mercedes at 1 life: lives stay 1, no game over', () => {
    state.lives = 1;
    cheat('mercedes');
    expect(state.lives).toBe(1);
    expect(emitsOf(scene, 'game-over')).toHaveLength(0);
  });

  it('mercedes with achieve agi: lives 1, no game over', () => {
    cheat('agi');
    cheat('mercedes');
    drive();
    expect(state.lives).toBe(1);
    expect(emitsOf(scene, 'game-over')).toHaveLength(0);
  });

  it('mercedes on a 3-route map: 3 cars, each clears enemies on its own branch', () => {
    expect(scene.map.routes.length).toBe(3);
    const onRoute = [0, 1, 2].map((route) => {
      const e = spawnEnemy(scene, 'legacy', { route });
      e.update(20000); // well into its own branch (legacy: 40 px/s → 800 px)
      return e;
    });
    cheat('mercedes');
    drive();
    expect(onRoute.map((e) => e.alive)).toEqual([false, false, false]);
    expect(emitsOf(scene, 'mercedes-crash')).toHaveLength(3);
  });

  it('hallucinate: fake bugs take different routes (random per fake)', () => {
    const rolls = [0, 0.5, 0.99];
    let k = 0;
    scene.rng = () => rolls[k++ % rolls.length];
    cheat('hallucinate');
    cheats.update(0);
    cheats.update(800);
    cheats.update(800);
    expect(state.enemies.map((e) => e.route)).toEqual([0, 1, 2]);
    expect(state.enemies.every((e) => e.fake)).toBe(true);
  });

  it('a fake vanishes at half of its own route length', () => {
    scene.rng = () => 0.99;
    cheat('hallucinate');
    cheats.update(0);
    const fake = state.enemies[0];
    const half = scene.map.routeLengths[fake.route] / 2;
    fake.update(((half - 10) / ENEMIES.bug.speed) * 1000);
    expect(fake.alive).toBe(true);
    fake.update((20 / ENEMIES.bug.speed) * 1000);
    expect(fake.alive).toBe(false);
  });

  it('enemies are bigger (404 Ghost clearly visible): radius bug 14, ticket 12, legacy 15, Kernel Panic boss 28', () => {
    expect(['bug', 'ticket', 'legacy', 'deadline'].map((t) => ENEMIES[t].radius)).toEqual([14, 12, 15, 28]);
  });
});
