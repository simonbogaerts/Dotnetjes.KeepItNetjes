import { describe, it, expect } from 'vitest';
import { ABILITIES } from '../../src/config.js';
import { createAbilityRunner } from '../../src/people/abilityRunner.js';
import { createState } from '../../src/state.js';
import { fakeScene, emitsOf } from '../helpers/fakeScene.js';

// An enemy that records damage and slows the way Enemy does (lowest factor, longest end).
function fakeEnemy(x, y, hp = 500) {
  const e = {
    x, y, hp, alive: true, slowFactor: 1, slowUntil: 0, hits: [], slows: [],
    takeDamage(d) { e.hits.push(d); e.hp -= d; if (e.hp <= 0) e.alive = false; },
    applySlow(f, ms) { e.slows.push([f, ms]); e.slowFactor = Math.min(e.slowFactor, f); },
  };
  return e;
}

describe('ability runner', () => {
  function setup({ money = 300, now = 1000 } = {}) {
    const scene = fakeScene();
    createState(scene);
    const state = scene.gameState;
    state.progress = { abilities: { sword: true, wine: true, coffee: true } };
    state.setMoney(money);
    scene.gameTime = now;
    const runner = createAbilityRunner(scene);
    return { scene, state, runner };
  }

  it('sword: pays once, 120 damage inside 64 px, nothing outside, cooldown set, one ability-used', () => {
    const { scene, state, runner } = setup();
    const near = fakeEnemy(130, 100);
    const far = fakeEnemy(200, 100);
    state.enemies.push(near, far);
    expect(runner.fire('sword', 100, 100)).toBe(true);
    expect(state.money).toBe(240);
    expect(near.hits).toEqual([120]);
    expect(far.hits).toEqual([]);
    expect(state.abilityReadyAt.sword).toBe(1000 + 12000);
    expect(emitsOf(scene, 'ability-used')).toEqual([['ability-used', 'sword', 100, 100]]);
  });

  it('firing again during the cooldown does nothing and pays nothing', () => {
    const { scene, state, runner } = setup();
    const near = fakeEnemy(100, 100);
    state.enemies.push(near);
    runner.fire('sword', 100, 100);
    expect(runner.fire('sword', 100, 100)).toBe(false);
    expect(state.money).toBe(240);
    expect(near.hits).toEqual([120]);
    expect(emitsOf(scene, 'ability-used')).toHaveLength(1);
  });

  it('€1 short: nothing happens', () => {
    const { scene, state, runner } = setup({ money: 59 });
    const near = fakeEnemy(100, 100);
    state.enemies.push(near);
    expect(runner.fire('sword', 100, 100)).toBe(false);
    expect(state.money).toBe(59);
    expect(near.hits).toEqual([]);
    expect(state.abilityReadyAt.sword).toBeUndefined();
    expect(emitsOf(scene, 'ability-used')).toEqual([]);
  });

  it('exactly enough money: fires and leaves €0', () => {
    const { state, runner } = setup({ money: 60 });
    expect(runner.fire('sword', 0, 0)).toBe(true);
    expect(state.money).toBe(0);
  });

  it('locked: nothing happens', () => {
    const { state, runner } = setup();
    state.progress.abilities = {};
    expect(runner.fire('coffee', 0, 0)).toBe(false);
    expect(state.money).toBe(300);
  });

  it('after the run is over: nothing happens', () => {
    const { state, runner } = setup();
    state.endGame();
    expect(runner.fire('sword', 0, 0)).toBe(false);
    expect(state.money).toBe(300);
  });

  it('perks: wine-tasting price and standup cooldown are used', () => {
    const { state, runner } = setup();
    state.perks.push('wine-tasting', 'standup');
    runner.fire('coffee', 0, 0);
    expect(state.money).toBe(300 - Math.floor(80 * 0.7));
    expect(state.abilityReadyAt.coffee).toBe(1000 + 17500);
  });

  it('wine: an enemy inside the puddle is slowed while there; the puddle is gone after puddleMs', () => {
    const { scene, state, runner } = setup();
    const inside = fakeEnemy(110, 100);
    const outside = fakeEnemy(300, 100);
    state.enemies.push(inside, outside);
    runner.fire('wine', 100, 100);
    expect(state.money).toBe(260);
    expect(runner.puddleCount()).toBe(1);

    for (let t = 1000; t <= 2000; t += 100) { scene.gameTime = t; runner.update(); } // 1 s inside
    expect(inside.slows.length).toBeGreaterThan(5);
    expect(inside.slows.every(([f]) => f === ABILITIES.wine.slowFactor)).toBe(true);
    expect(outside.slows).toEqual([]);

    scene.gameTime = 1000 + ABILITIES.wine.puddleMs;
    runner.update();
    expect(runner.puddleCount()).toBe(0);
    const before = inside.slows.length;
    scene.gameTime += 100;
    runner.update();
    expect(inside.slows.length).toBe(before);
  });

  it('wine: an enemy walking into the puddle later gets slowed too', () => {
    const { scene, state, runner } = setup();
    const walker = fakeEnemy(300, 100);
    state.enemies.push(walker);
    runner.fire('wine', 100, 100);
    runner.update();
    expect(walker.slows).toEqual([]);
    walker.x = 120;
    scene.gameTime = 2000;
    runner.update();
    expect(walker.slows).toHaveLength(1);
  });

  it('wine: does not weaken or stretch a stronger slow (a frozen enemy stays frozen only for its own freeze)', () => {
    const { state, runner } = setup();
    const frozen = fakeEnemy(100, 100);
    frozen.slowFactor = 0;
    state.enemies.push(frozen);
    runner.fire('wine', 100, 100);
    runner.update();
    expect(frozen.slows).toEqual([]);
  });

  it('coffee: enemies in radius freeze (slowFactor 0) for freezeMs', () => {
    const { state, runner } = setup();
    const near = fakeEnemy(150, 100);
    const far = fakeEnemy(200, 100);
    state.enemies.push(near, far);
    runner.fire('coffee', 100, 100);
    expect(near.slows).toEqual([[0, ABILITIES.coffee.freezeMs]]);
    expect(far.slows).toEqual([]);
  });

  it('the run ends: puddles are cleaned up on the next update', () => {
    const { scene, state, runner } = setup();
    runner.fire('wine', 100, 100);
    state.endGame();
    scene.gameTime = 1100;
    runner.update();
    expect(runner.puddleCount()).toBe(0);
  });
});
