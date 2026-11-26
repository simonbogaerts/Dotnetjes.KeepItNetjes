import { describe, it, expect } from 'vitest';
import { TOWERS } from '../../src/config.js';
import { inRange, pickTarget, targetsInRange, isBuffed, towerDamage, shoot } from '../../src/people/combat.js';
import { effectiveStats } from '../../src/people/stats.js';

const tower = (key, x = 0, y = 0, extra = {}) => ({
  key, def: TOWERS[key], stats: effectiveStats(key), x, y, ...extra,
});
const enemy = (x, y, remaining = 100, alive = true) => ({ x, y, remaining, alive });

describe('targeting', () => {
  it('inRange uses distance between centres', () => {
    const dev = tower('dev');
    expect(inRange(dev, enemy(110, 0))).toBe(true);
    expect(inRange(dev, enemy(111, 0))).toBe(false);
  });

  it('inRange uses the effective range', () => {
    const dev = tower('dev', 0, 0, { stats: effectiveStats('dev', { range: 3 }) });
    expect(inRange(dev, enemy(140, 0))).toBe(true);
  });

  it('pickTarget prefers the enemy closest to the bell', () => {
    const close = enemy(50, 0, 10);
    expect(pickTarget(tower('dev'), [enemy(20, 0, 90), close])).toBe(close);
  });

  it('pickTarget on two branches: lowest remaining wins, even if the other walked further', () => {
    const a = { ...enemy(30, 0, 50), progress: 100 };
    const b = { ...enemy(40, 0, 80), progress: 300 };
    expect(pickTarget(tower('dev'), [b, a])).toBe(a);
  });

  it('pickTarget ignores dead and out-of-range', () => {
    expect(pickTarget(tower('dev'), [enemy(10, 0, 1, false), enemy(500, 0, 5)])).toBeNull();
  });

  it('targetsInRange returns all in range', () => {
    const hits = targetsInRange(tower('hr'), [enemy(50, 0), enemy(70, 0), enemy(80, 0)]);
    expect(hits).toHaveLength(2);
  });

  it('targetsInRange skips dead enemies', () => {
    expect(targetsInRange(tower('hr'), [enemy(10, 0, 0, false)])).toEqual([]);
  });
});

// Enemies that record the damage they take and die at 0 hp.
const target = (x, y, hp = 100, remaining = 100) => {
  const e = { x, y, hp, remaining, alive: true, hits: [] };
  e.takeDamage = (d) => { e.hits.push(d); e.hp -= d; if (e.hp <= 0) e.alive = false; };
  return e;
};

describe('shoot', () => {
  it('a single-target shot never hits a neighbour', () => {
    const main = target(50, 0, 100, 10);
    const near = target(60, 0, 100, 20);
    const dev = tower('dev', 0, 0, { stats: effectiveStats('dev') });
    expect(shoot(dev, [dev], [main, near])).toEqual([main]);
    expect(main.hits).toEqual([8]);
    expect(near.hits).toEqual([]);
  });

  it('area towers (HR) hit everyone in range once', () => {
    const a = target(10, 0);
    const b = target(20, 0);
    const hr = tower('hr');
    expect(shoot(hr, [hr], [a, b])).toHaveLength(2);
    expect(a.hits).toEqual([6]);
    expect(b.hits).toEqual([6]);
  });

  it('nothing in range: no shot', () => {
    const dev = tower('dev');
    expect(shoot(dev, [dev], [target(500, 0)])).toEqual([]);
  });
});

describe('damage', () => {
  it('base damage', () => {
    const dev = tower('dev');
    expect(towerDamage(dev, [dev])).toBe(8);
  });

  it('uses the effective damage', () => {
    const dev = tower('dev', 0, 0, { stats: { ...effectiveStats('dev'), damage: 20 } });
    expect(towerDamage(dev, [dev])).toBe(20);
  });

  it('a leftover sword flag no longer changes damage (upgrades removed)', () => {
    const dev = tower('dev', 0, 0, { sword: true });
    expect(towerDamage(dev, [dev])).toBe(8);
  });

  it('buff near TM', () => {
    const dev = tower('dev');
    const tm = tower('tm', 100, 0);
    expect(isBuffed(dev, [dev, tm])).toBe(true);
    expect(towerDamage(dev, [dev, tm])).toBe(12);
  });

  it("the buff strength comes from the TM's stats.buff", () => {
    const dev = tower('dev');
    const tm = tower('tm', 100, 0, { stats: effectiveStats('tm', { buff: 1 }) });
    expect(towerDamage(dev, [dev, tm])).toBeCloseTo(8 * 1.65);
  });

  it("isBuffed uses the TM's effective range", () => {
    const dev = tower('dev');
    const tm = tower('tm', 130, 0);
    expect(isBuffed(dev, [dev, tm])).toBe(false);
    tm.stats = effectiveStats('tm', { range: 2 }); // 110 × 1.2 = 132
    expect(isBuffed(dev, [dev, tm])).toBe(true);
  });

  it('no buff out of TM range', () => {
    const dev = tower('dev');
    const tm = tower('tm', 200, 0);
    expect(towerDamage(dev, [dev, tm])).toBe(8);
  });

  it('TM does not buff itself', () => {
    const tm = tower('tm');
    expect(isBuffed(tm, [tm])).toBe(false);
  });
});

// Office darkness (gimmicks plan, Task 2): only monsters in the light can be hit.
// `lit: false` = in the dark; enemies without the field (other maps, old tests) count as lit.
describe('darkness: only lit enemies', () => {
  const dark = (x, y, remaining = 100) => ({ ...enemy(x, y, remaining), lit: false });
  const darkTarget = (x, y, hp = 100, remaining = 100) => Object.assign(target(x, y, hp, remaining), { lit: false });

  it('an unlit enemy is never picked, even when closest to the bell', () => {
    const near = dark(10, 0, 5);
    const lit = { ...enemy(20, 0, 50), lit: true };
    expect(pickTarget(tower('dev'), [near, lit])).toBe(lit);
  });

  it('only unlit enemies in range: no target', () => {
    expect(pickTarget(tower('dev'), [dark(10, 0)])).toBeNull();
    expect(targetsInRange(tower('hr'), [dark(10, 0)])).toEqual([]);
  });

  it('only unlit enemies in range: no shot, no damage', () => {
    const d = darkTarget(10, 0);
    const dev = tower('dev');
    expect(shoot(dev, [dev], [d])).toEqual([]);
    expect(d.hits).toEqual([]);
  });


  it('HR area hit skips unlit enemies', () => {
    const lit = target(10, 0);
    const d = darkTarget(20, 0);
    const hr = tower('hr');
    expect(shoot(hr, [hr], [lit, d])).toEqual([lit]);
    expect(d.hits).toEqual([]);
  });

  it('lit: true and a missing lit field both count as lit', () => {
    const a = { ...enemy(10, 0, 10), lit: true };
    const b = enemy(20, 0, 20);
    expect(targetsInRange(tower('hr'), [a, b])).toEqual([a, b]);
  });
});
