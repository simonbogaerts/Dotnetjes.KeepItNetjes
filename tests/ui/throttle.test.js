import { describe, it, expect } from 'vitest';
import { createThrottle } from '../../src/ui/throttle.js';

describe('createThrottle', () => {
  it('allows once, then blocks for ms', () => {
    const t = createThrottle(80);
    expect(t(0)).toBe(true);
    expect(t(79)).toBe(false);
    expect(t(80)).toBe(true);
    expect(t(100)).toBe(false);
  });

  it('a blocked call does not extend the wait', () => {
    const t = createThrottle(80);
    t(0);
    t(50);
    expect(t(80)).toBe(true);
  });

  it('separate throttles are independent', () => {
    const a = createThrottle(80);
    const b = createThrottle(80);
    expect(a(0)).toBe(true);
    expect(b(10)).toBe(true);
  });
});
