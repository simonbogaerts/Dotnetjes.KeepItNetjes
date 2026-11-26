// state.bestWave is still loaded at run start (shown on the end overlay) until D's progress store
// (phase 3, D5/D6) owns the best wave.
import { describe, it, expect, afterEach } from 'vitest';
import { createState } from '../../src/state.js';
import { BEST_WAVE_KEY } from '../../src/world/bestWave.js';
import { fakeScene } from '../helpers/fakeScene.js';

describe('best wave at run start', () => {
  afterEach(() => {
    delete globalThis.localStorage;
  });

  it('createState loads the best wave from storage', () => {
    globalThis.localStorage = { getItem: (k) => (k === BEST_WAVE_KEY ? '7' : null), setItem() {} };
    expect(createState(fakeScene()).bestWave).toBe(7);
  });

  it('createState works without any storage (private window)', () => {
    expect(createState(fakeScene()).bestWave).toBe(0);
  });
});
