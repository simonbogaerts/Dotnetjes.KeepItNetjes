import { describe, it, expect } from 'vitest';
import { createClock, SPEEDS } from '../../src/world/clock.js';

describe('game clock', () => {
  it('starts at 1x and time 0', () => {
    const clock = createClock();
    expect(clock.speed).toBe(1);
    expect(clock.time).toBe(0);
  });

  it('advances game time by delta at 1x', () => {
    const clock = createClock();
    expect(clock.advance(16)).toBe(16);
    expect(clock.time).toBe(16);
  });

  it('toggles to 2x and doubles the delta', () => {
    const clock = createClock();
    clock.advance(16);
    expect(clock.toggle()).toBe(2);
    expect(clock.advance(16)).toBe(32);
    expect(clock.time).toBe(48);
  });

  it('cycles 1x -> 2x -> 3x -> 4x -> back to 1x', () => {
    expect(SPEEDS).toEqual([1, 2, 3, 4]);
    const clock = createClock();
    expect([clock.toggle(), clock.toggle(), clock.toggle(), clock.toggle()]).toEqual([2, 3, 4, 1]);
  });

  it('at 4x a frame advances four times as much game time', () => {
    const clock = createClock();
    clock.toggle();
    clock.toggle();
    clock.toggle();
    expect(clock.advance(16)).toBe(64);
    expect(clock.time).toBe(64);
  });
});
