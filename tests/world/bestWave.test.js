// Review Focus 5: broken or blocked localStorage must never break the game.
import { describe, it, expect } from 'vitest';
import { loadBest, saveBest, BEST_WAVE_KEY } from '../../src/world/bestWave.js';

const memoryStorage = (initial = {}) => {
  const data = { ...initial };
  return {
    data,
    getItem: (k) => (k in data ? data[k] : null),
    setItem: (k, v) => { data[k] = String(v); },
  };
};
const brokenStorage = {
  getItem() { throw new Error('SecurityError'); },
  setItem() { throw new Error('QuotaExceededError'); },
};

describe('best wave', () => {
  it('uses the agreed storage key', () => {
    expect(BEST_WAVE_KEY).toBe('keepitnetjes.bestWave');
  });

  it('empty storage → 0', () => {
    expect(loadBest(memoryStorage())).toBe(0);
  });

  it('garbage value → 0', () => {
    expect(loadBest(memoryStorage({ [BEST_WAVE_KEY]: 'abc' }))).toBe(0);
    expect(loadBest(memoryStorage({ [BEST_WAVE_KEY]: '-3' }))).toBe(0);
  });

  it('no storage at all → 0', () => {
    expect(loadBest(null)).toBe(0);
  });

  it('a lower wave never overwrites the best', () => {
    const s = memoryStorage();
    expect(saveBest(s, 3)).toBe(3);
    expect(saveBest(s, 2)).toBe(3);
    expect(s.data[BEST_WAVE_KEY]).toBe('3');
    expect(loadBest(s)).toBe(3);
  });

  it('storage that throws: load gives 0, save returns the wave, nothing throws', () => {
    expect(loadBest(brokenStorage)).toBe(0);
    expect(saveBest(brokenStorage, 4)).toBe(4);
    expect(saveBest(null, 4)).toBe(4);
  });
});
