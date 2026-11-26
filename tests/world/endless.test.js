import { describe, it, expect } from 'vitest';
import { ENDLESS } from '../../src/config.js';
import { generateWave } from '../../src/world/endless.js';

const count = (wave, type) => wave.groups.find((g) => g.type === type)?.count ?? 0;
const total = (wave) => wave.groups.reduce((sum, g) => sum + g.count, 0);

describe('endless waves', () => {
  it('config', () => {
    expect(ENDLESS).toEqual({ hpStep: 0.35, bossEvery: 5, bugPerWave: 3, ticketPerWave: 3, legacyPerWave: 1 });
  });

  it('wave 6: 22 bugs, 15 tickets, 6 legacy, no Deadline, HP ×1.35', () => {
    const w = generateWave(6);
    expect([count(w, 'bug'), count(w, 'ticket'), count(w, 'legacy'), count(w, 'deadline')]).toEqual([22, 15, 6, 0]);
    expect(w.hpMultiplier).toBeCloseTo(1.35);
  });

  it('wave 10: a Deadline boss and HP ×2.75', () => {
    const w = generateWave(10);
    expect(w.groups).toContainEqual({ type: 'deadline', count: 1 });
    expect(w.hpMultiplier).toBeCloseTo(2.75);
  });

  it('wave 5: 19 bugs, 12 tickets, 5 legacy, one Deadline', () => {
    const w = generateWave(5);
    expect([count(w, 'bug'), count(w, 'ticket'), count(w, 'legacy'), count(w, 'deadline')]).toEqual([19, 12, 5, 1]);
  });

  it('scales faster than before: wave 10 has >= 70 enemies and HP >= ×2.5', () => {
    const w = generateWave(10);
    expect(total(w)).toBeGreaterThanOrEqual(70);
    expect(w.hpMultiplier).toBeGreaterThanOrEqual(2.5);
  });

  it('a Deadline every 5th wave only', () => {
    const bosses = [6, 7, 8, 9, 10, 11, 15, 20].map((n) => count(generateWave(n), 'deadline'));
    expect(bosses).toEqual([0, 0, 0, 0, 1, 0, 1, 1]);
  });

  it('gets harder every wave: more enemies and more HP', () => {
    for (let n = 6; n < 20; n++) {
      expect(total(generateWave(n + 1))).toBeGreaterThan(total(generateWave(n)));
      expect(generateWave(n + 1).hpMultiplier).toBeGreaterThan(generateWave(n).hpMultiplier);
    }
  });
});

describe('endless waves from wave 5 (phase 3)', () => {
  it('wave 5 is generated: one Deadline, HP ×1', () => {
    const w = generateWave(5);
    expect(w.groups).toContainEqual({ type: 'deadline', count: 1 });
    expect(w.hpMultiplier).toBeCloseTo(1);
  });
});
