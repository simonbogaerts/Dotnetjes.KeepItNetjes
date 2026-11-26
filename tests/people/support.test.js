// Fixes-02 Task 5: the Light, the first (inert) support person.
import { describe, it, expect } from 'vitest';
import { TOWERS } from '../../src/config.js';
import { isBuffed, readyToFire } from '../../src/people/combat.js';
import { effectiveStats } from '../../src/people/stats.js';

const person = (key, x = 0, y = 0, extra = {}) => ({ key, def: TOWERS[key], stats: effectiveStats(key), x, y, lastShot: 0, ...extra });

describe('Light (support)', () => {
  it('config', () => {
    expect(TOWERS.light).toEqual({ name: 'Light', price: 50, limit: null, range: 80, damage: 0, fireMs: 0, mode: 'support', support: true, color: 0xfff2a8 });
  });

  it('a Light next to a Talent Manager is not buffed (no 🍷)', () => {
    const light = person('light');
    const tm = person('tm', 32, 0);
    expect(isBuffed(light, [light, tm])).toBe(false);
  });

  it('a Light never fires, even long after its last shot', () => {
    expect(readyToFire(person('light'), 999999)).toBe(false);
  });

  it('readyToFire: attackers wait for their fire interval; the Talent Manager never fires', () => {
    const dev = person('dev', 0, 0, { lastShot: 1000 });
    expect(readyToFire(dev, 1299)).toBe(false);
    expect(readyToFire(dev, 1300)).toBe(true);
    expect(readyToFire(person('tm'), 999999)).toBe(false);
  });
});