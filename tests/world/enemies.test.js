import { ECONOMY, ENEMIES } from '../../src/config.js';
import { describe, it, expect, beforeEach } from 'vitest';
import { createState } from '../../src/state.js';
import { Enemy, spawnEnemy, updateEnemies } from '../../src/world/enemies.js';
import { fakeScene, emitsOf } from '../helpers/fakeScene.js';

const TIPSY = 0xb36bff;

describe('enemies', () => {
  let scene;
  let state;

  beforeEach(() => {
    scene = fakeScene();
    state = createState(scene);
  });

  it('double kill pays once', () => {
    const bug = new Enemy(scene, 'bug');
    bug.takeDamage(30);
    bug.takeDamage(30);
    expect(state.money).toBe(ECONOMY.startMoney + ENEMIES.bug.reward);
    expect(emitsOf(scene, 'enemy-killed')).toHaveLength(1);
  });

  it('walking to the end leaks one life', () => {
    const bug = new Enemy(scene, 'bug');
    bug.update(100000);
    expect(bug.alive).toBe(false);
    expect(state.lives).toBe(9);
    expect(emitsOf(scene, 'enemy-leaked')).toHaveLength(1);
  });

  it('deadline leak takes all lives', () => {
    const deadline = new Enemy(scene, 'deadline');
    deadline.update(10000000);
    expect(state.lives).toBe(0);
    expect(emitsOf(scene, 'game-over')).toHaveLength(1);
  });

  it('slow halves distance', () => {
    const normal = new Enemy(scene, 'bug');
    const slowed = new Enemy(scene, 'bug');
    slowed.applySlow(0.5, 2000);
    normal.update(1000);
    slowed.update(1000);
    expect(slowed.progress).toBeCloseTo(normal.progress / 2);
  });

  it('slow expires', () => {
    const normal = new Enemy(scene, 'bug');
    const slowed = new Enemy(scene, 'bug');
    slowed.applySlow(0.5, 2000);
    scene.gameTime = 3000;
    normal.update(1000);
    slowed.update(1000);
    expect(slowed.progress).toBeCloseTo(normal.progress);
    expect(slowed.slowFactor).toBe(1);
  });

  it('slow ends in game time', () => {
    const bug = new Enemy(scene, 'bug');
    scene.gameTime = 0;
    bug.applySlow(0.5, 2000);
    scene.gameTime = 1999;
    bug.update(1);
    expect(bug.slowFactor).toBe(0.5);
    scene.gameTime = 2000;
    bug.update(1);
    expect(bug.slowFactor).toBe(1);
  });

  it('a short wine hit does not cut a longer slow (rate limit) short', () => {
    const bug = new Enemy(scene, 'bug');
    scene.gameTime = 0;
    bug.applySlow(0.5, 10000); // rate limit
    scene.gameTime = 1000;
    bug.applySlow(0.5, 2000); // walks past a wine tower
    scene.gameTime = 9000;
    bug.update(1);
    expect(bug.slowFactor).toBe(0.5);
    scene.gameTime = 10000;
    bug.update(1);
    expect(bug.slowFactor).toBe(1);
  });

  it('a new slow still extends one that is about to end', () => {
    const bug = new Enemy(scene, 'bug');
    scene.gameTime = 0;
    bug.applySlow(0.5, 2000);
    scene.gameTime = 1500;
    bug.applySlow(0.5, 2000);
    scene.gameTime = 3000;
    bug.update(1);
    expect(bug.slowFactor).toBe(0.5);
  });

  it('a short freeze on a rate-limited enemy ends after its own time, then the slow continues', () => {
    const bug = new Enemy(scene, 'bug');
    scene.gameTime = 0;
    bug.applySlow(0.5, 10000); // rate limit
    bug.applySlow(0, 3000); // Coffee break
    scene.gameTime = 2999;
    bug.update(1);
    expect(bug.slowFactor).toBe(0);
    scene.gameTime = 3000;
    bug.update(1);
    expect(bug.slowFactor).toBe(0.5); // not frozen for the rate limit's 10 s
    scene.gameTime = 10000;
    bug.update(1);
    expect(bug.slowFactor).toBe(1);
  });

  it('a long weak slow on a frozen enemy does not make the freeze longer', () => {
    const bug = new Enemy(scene, 'bug');
    scene.gameTime = 0;
    bug.applySlow(0, 3000);
    scene.gameTime = 1000;
    bug.applySlow(0.5, 2000); // ends at 3000 too
    bug.applySlow(0.5, 8000); // ends at 9000
    scene.gameTime = 3000;
    bug.update(1);
    expect(bug.slowFactor).toBe(0.5);
    scene.gameTime = 9000;
    bug.update(1);
    expect(bug.slowFactor).toBe(1);
  });

  it('a frozen enemy does not move', () => {
    const bug = new Enemy(scene, 'bug');
    bug.applySlow(0, 3000);
    bug.update(1000);
    expect(bug.progress).toBe(0);
  });

  it('slow ignores real time (only game time counts)', () => {
    const bug = new Enemy(scene, 'bug');
    bug.applySlow(0.5, 2000);
    scene.time.now = 999999;
    bug.update(1);
    expect(bug.slowFactor).toBe(0.5);
  });

  it('slowed placeholder turns tipsy purple and back to its colour when the slow expires', () => {
    const bug = new Enemy(scene, 'bug');
    bug.applySlow(0.5, 2000);
    expect(bug.sprite.calls).toContainEqual(['setFillStyle', TIPSY]);
    scene.gameTime = 3000;
    bug.update(16);
    expect(bug.sprite.calls).toContainEqual(['setFillStyle', 0x55cc55]);
  });

  it('slowed sprite is tinted tipsy purple and the tint clears when the slow expires', () => {
    scene.textures.exists = (key) => key === 'bug';
    const bug = new Enemy(scene, 'bug');
    expect(bug.sprite.key).toBe('bug');
    bug.applySlow(0.5, 2000);
    expect(bug.sprite.calls).toContainEqual(['setTint', TIPSY]);
    scene.gameTime = 3000;
    bug.update(16);
    expect(bug.sprite.calls).toContainEqual(['clearTint']);
  });

  it('updateEnemies drops dead enemies from the state', () => {
    const a = spawnEnemy(scene, 'bug');
    spawnEnemy(scene, 'bug');
    a.takeDamage(999);
    updateEnemies(scene, 16);
    expect(state.enemies).toHaveLength(1);
  });

  it('takeDamage emits enemy-hit for a living enemy', () => {
    const bug = new Enemy(scene, 'bug');
    bug.takeDamage(10);
    expect(emitsOf(scene, 'enemy-hit')).toEqual([['enemy-hit', bug, 10]]);
  });

  it('a dead enemy is not hit again', () => {
    const bug = new Enemy(scene, 'bug');
    bug.takeDamage(999);
    bug.takeDamage(5);
    expect(emitsOf(scene, 'enemy-hit')).toHaveLength(1);
  });

  it('hpMultiplier makes stronger enemies', () => {
    const bug = new Enemy(scene, 'bug', { hpMultiplier: 2 });
    expect(bug.hp).toBe(ENEMIES.bug.hp * 2);
    expect(bug.maxHp).toBe(ENEMIES.bug.hp * 2);
  });

  it('spawnEnemy passes options through', () => {
    const bug = spawnEnemy(scene, 'bug', { hpMultiplier: 2, fake: true });
    expect(bug.maxHp).toBe(ENEMIES.bug.hp * 2);
    expect(bug.fake).toBe(true);
  });

  it('a fake enemy killed pays nothing but still counts as killed', () => {
    const fake = new Enemy(scene, 'bug', { fake: true });
    fake.takeDamage(999);
    expect(state.money).toBe(ECONOMY.startMoney);
    expect(emitsOf(scene, 'enemy-killed')).toHaveLength(1);
  });

  it('a fake enemy vanishes silently halfway down the path', () => {
    const fake = new Enemy(scene, 'bug', { fake: true });
    fake.update(100000);
    expect(fake.alive).toBe(false);
    expect(state.lives).toBe(ECONOMY.lives);
    expect(emitsOf(scene, 'enemy-leaked')).toHaveLength(0);
    expect(emitsOf(scene, 'enemy-killed')).toHaveLength(0);
  });

  it('a fake enemy is still alive before halfway', () => {
    const fake = new Enemy(scene, 'bug', { fake: true });
    fake.update(100);
    expect(fake.alive).toBe(true);
  });

  it('immortal: the Deadline leaking leaves 1 life and no game over', () => {
    state.immortal = true;
    new Enemy(scene, 'deadline').update(10000000);
    expect(state.lives).toBe(1);
    expect(emitsOf(scene, 'game-over')).toHaveLength(0);
  });

  it('health bar appears on the first hit, shrinks, and is removed on death', () => {
    const bug = new Enemy(scene, 'bug');
    expect(bug.healthBar).toBeUndefined();
    bug.takeDamage(15);
    expect(bug.healthBar).toBeDefined();
    expect(bug.healthBar.fill.calls).toContainEqual(['setSize', 10, 3]);
    bug.takeDamage(999);
    expect(bug.healthBar.bg.destroyed).toBe(true);
    expect(bug.healthBar.fill.destroyed).toBe(true);
  });

  it('health bar follows the enemy', () => {
    const bug = new Enemy(scene, 'bug');
    bug.takeDamage(1);
    bug.update(1000);
    expect(bug.healthBar.bg.x).toBeCloseTo(bug.x);
    expect(bug.healthBar.bg.y).toBeCloseTo(bug.y - (ENEMIES.bug.radius + 6)); // just above the sprite, whatever its size
  });

  it('a new enemy walks route 0 with the whole route still to go', () => {
    const bug = new Enemy(scene, 'bug');
    expect(bug.route).toBe(0);
    expect(bug.remaining).toBe(scene.map.routeLengths[0]);
    expect({ x: bug.x, y: bug.y }).toEqual(scene.map.routes[0][0]);
  });

  it('remaining drops by the distance walked', () => {
    const bug = new Enemy(scene, 'bug');
    bug.update(1000);
    expect(bug.remaining).toBeCloseTo(scene.map.routeLengths[0] - bug.progress);
    expect(bug.progress).toBeCloseTo(ENEMIES.bug.speed);
  });

  it('an enemy follows the route it was given', () => {
    scene.map = { ...scene.map, routes: [scene.map.routes[0], [{ x: 0, y: 0 }, { x: 100, y: 0 }]], routeLengths: [scene.map.routeLengths[0], 100] };
    const bug = new Enemy(scene, 'bug', { route: 1 });
    expect(bug.route).toBe(1);
    expect(bug.remaining).toBe(100);
    bug.update(500);
    expect(bug.y).toBe(0);
    expect(bug.x).toBeCloseTo(ENEMIES.bug.speed / 2);
  });

  it('a fake on route 1 vanishes halfway along its own route', () => {
    scene.map = { ...scene.map, routes: [scene.map.routes[0], [{ x: 0, y: 0 }, { x: 100, y: 0 }]], routeLengths: [scene.map.routeLengths[0], 100] };
    const fake = new Enemy(scene, 'bug', { route: 1, fake: true });
    fake.update(40 / ENEMIES.bug.speed * 1000);
    expect(fake.alive).toBe(true);
    fake.update(20 / ENEMIES.bug.speed * 1000);
    expect(fake.alive).toBe(false);
    expect(state.lives).toBe(ECONOMY.lives);
  });

  it('spawnEnemy picks a random route when none is given (scene.rng)', () => {
    const three = { ...scene.map, routes: [scene.map.routes[0], scene.map.routes[0], scene.map.routes[0]], routeLengths: [1, 2, 3].map(() => scene.map.routeLengths[0]) };
    scene.map = three;
    scene.rng = () => 0.99;
    expect(spawnEnemy(scene, 'bug').route).toBe(2);
    scene.rng = () => 0;
    expect(spawnEnemy(scene, 'bug').route).toBe(0);
    scene.rng = () => 0.5;
    expect(spawnEnemy(scene, 'bug').route).toBe(1);
  });

  it('spawnEnemy keeps a given route', () => {
    scene.map = { ...scene.map, routes: [scene.map.routes[0], scene.map.routes[0]], routeLengths: [scene.map.routeLengths[0], scene.map.routeLengths[0]] };
    scene.rng = () => 0.99;
    expect(spawnEnemy(scene, 'bug', { route: 0 }).route).toBe(0);
  });
});

// Office darkness (gimmicks plan, Task 1): every enemy knows whether it stands in the light.
describe('enemy.lit', () => {
  let scene;

  beforeEach(() => {
    scene = fakeScene();
    createState(scene);
  });

  // Lit only within `reach` px (along the route) of the spawn, so walking on makes the enemy go dark.
  const litNearSpawn = (reach) => {
    const start = scene.map.routes[0][0];
    scene.lighting = { lights: [], update() {}, isLit: (x, y) => Math.hypot(x - start.x, y - start.y) <= reach };
  };
  const litEvents = () => emitsOf(scene, 'enemy-lit');

  it('no lighting on the scene (non-dark map): always lit', () => {
    delete scene.lighting;
    const bug = new Enemy(scene, 'bug', { route: 0 });
    expect(bug.lit).toBe(true);
    bug.update(200);
    expect(bug.lit).toBe(true);
  });

  it('starts with the value from the lighting and announces it once', () => {
    scene.lighting = { lights: [], update() {}, isLit: () => false };
    const bug = new Enemy(scene, 'bug', { route: 0 });
    expect(bug.lit).toBe(false);
    expect(litEvents()).toEqual([['enemy-lit', bug, false]]);
  });

  it('walking out of the light flips lit to false and emits enemy-lit once', () => {
    litNearSpawn(20);
    const bug = new Enemy(scene, 'bug', { route: 0 });
    expect(bug.lit).toBe(true);
    bug.update(100); // ~10 px: still lit
    expect(litEvents()).toHaveLength(1);
    bug.update(500); // well past 20 px
    expect(bug.lit).toBe(false);
    bug.update(100); // still dark: no new event
    expect(litEvents()).toEqual([['enemy-lit', bug, true], ['enemy-lit', bug, false]]);
  });

  it('a lamp switching on lights a standing enemy on its next update', () => {
    let on = false;
    scene.lighting = { lights: [], update() {}, isLit: () => on };
    const bug = new Enemy(scene, 'bug', { route: 0 });
    on = true;
    bug.update(0);
    expect(bug.lit).toBe(true);
    expect(litEvents().at(-1)).toEqual(['enemy-lit', bug, true]);
  });
});

// The boss (Kernel Panic, type 'deadline', every 5 waves) enrages at half HP: enraged sprite, double speed.
describe('boss enrage', () => {
  let scene;

  beforeEach(() => {
    scene = fakeScene();
    createState(scene);
  });

  const half = () => ENEMIES.deadline.hp * ENEMIES.deadline.enrage.at;
  // px walked in `ms` (the first route segment is long enough for these short steps)
  const walked = (enemy, ms) => {
    const before = enemy.progress;
    enemy.update(ms);
    return enemy.progress - before;
  };

  it('the boss is the Kernel Panic and enrages at 50 % HP with double speed', () => {
    expect(ENEMIES.deadline.name).toBe('Kernel Panic');
    expect(ENEMIES.deadline.enrage).toEqual({ at: 0.5, speed: 2, sprite: 'deadline-enraged' });
  });

  it('not enraged above half HP', () => {
    const boss = new Enemy(scene, 'deadline');
    boss.takeDamage(half() - 1);
    expect(boss.enraged).toBe(false);
    expect(emitsOf(scene, 'boss-enraged')).toHaveLength(0);
  });

  it('enrages once when HP drops to half, and emits boss-enraged once', () => {
    const boss = new Enemy(scene, 'deadline');
    boss.takeDamage(half());
    expect(boss.enraged).toBe(true);
    boss.takeDamage(10);
    expect(emitsOf(scene, 'boss-enraged')).toEqual([['boss-enraged', boss]]);
  });

  it('a big hit from full straight below half still enrages', () => {
    const boss = new Enemy(scene, 'deadline');
    boss.takeDamage(ENEMIES.deadline.hp * 0.9);
    expect(boss.enraged).toBe(true);
  });

  it('enraged walks twice as far in the same time', () => {
    const calm = new Enemy(scene, 'deadline');
    const angry = new Enemy(scene, 'deadline');
    angry.takeDamage(half());
    expect(walked(angry, 100)).toBeCloseTo(2 * walked(calm, 100));
  });

  it('killed outright: no enrage', () => {
    const boss = new Enemy(scene, 'deadline');
    boss.takeDamage(ENEMIES.deadline.hp);
    expect(boss.alive).toBe(false);
    expect(emitsOf(scene, 'boss-enraged')).toHaveLength(0);
  });

  it('normal monsters never enrage', () => {
    const ticket = new Enemy(scene, 'ticket');
    ticket.takeDamage(ENEMIES.ticket.hp * 0.6);
    expect(ticket.enraged).toBe(false);
    expect(emitsOf(scene, 'boss-enraged')).toHaveLength(0);
  });
});

describe('kills per type (fixes-02 bestiary)', () => {
  it('a real kill counts per type; a fake bug does not', () => {
    const scene = fakeScene();
    const state = createState(scene);
    const ticket = new Enemy(scene, 'ticket');
    const fake = spawnEnemy(scene, 'bug', { fake: true });
    ticket.takeDamage(1e9);
    fake.takeDamage(1e9);
    expect(state.killsByType).toEqual({ ticket: 1 });
    expect(state.kills).toBe(1);
  });
});