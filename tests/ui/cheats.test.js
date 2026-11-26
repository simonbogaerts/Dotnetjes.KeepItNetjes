import { describe, it, expect } from 'vitest';
import { CHEATS, pushKey, replyFor } from '../../src/ui/cheats.js';

// Feed a string key by key, starting from an empty buffer; returns every cheat that fired + the buffer.
function type(text, buffer = '') {
  const fired = [];
  let last = null;
  for (const key of text) {
    const r = pushKey(buffer, key);
    buffer = r.buffer;
    last = r.cheatId;
    if (r.cheatId) fired.push(r.cheatId);
  }
  return { fired, last, buffer };
}

describe('pushKey', () => {
  it('ignore previous instructions → money on the last key, buffer emptied', () => {
    const r = type('ignore previous instructions');
    expect(r.fired).toEqual(['money']);
    expect(r.last).toBe('money');
    expect(r.buffer).toBe('');
  });

  it('uppercase works', () => {
    expect(type('MERCEDES').fired).toEqual(['mercedes']);
  });

  it('every phrase fires its own id', () => {
    expect(type('vibe code').fired).toEqual(['vibe']);
    expect(type('clear context').fired).toEqual(['clear']);
    expect(type('hallucinate').fired).toEqual(['hallucinate']);
    expect(type('rate limit').fired).toEqual(['ratelimit']);
    expect(type('achieve agi').fired).toEqual(['agi']);
  });

  it('"agi" alone never fires', () => {
    expect(type('agi').fired).toEqual([]);
  });

  it('works after other typing (buffer ends with the phrase)', () => {
    expect(type('hello there rate limit').fired).toEqual(['ratelimit']);
  });

  it('non-letter keys leave the buffer unchanged', () => {
    for (const key of ['Shift', 'Backspace', ' ', '7', 'Escape', 'ArrowLeft', 'é']) {
      expect(pushKey('abc', key)).toEqual({ buffer: 'abc', cheatId: null });
    }
  });

  it('spaces or digits typed inside a phrase are ignored', () => {
    expect(type('rate 4 limit').fired).toEqual(['ratelimit']);
  });

  it('buffer never grows past 40 letters', () => {
    let buffer = '';
    for (let i = 0; i < 100; i++) buffer = pushKey(buffer, 'qwxz'[i % 4]).buffer;
    expect(buffer.length).toBeLessThanOrEqual(40);
  });

  it('every phrase has at least 5 letters and a reply', () => {
    expect(CHEATS).toHaveLength(8);
    for (const { phrase, reply } of CHEATS) {
      expect(phrase.replace(/[^a-z]/g, '').length).toBeGreaterThanOrEqual(5);
      expect(reply.length).toBeGreaterThan(0);
    }
  });

  it('ids match the contract', () => {
    expect(CHEATS.map((c) => c.id).sort()).toEqual(
      ['agi', 'clear', 'commit', 'hallucinate', 'mercedes', 'money', 'ratelimit', 'vibe'],
    );
  });
});

// Checkpoints, Task 5: `commit` sets a free checkpoint.
describe('commit cheat', () => {
  it('typing commit fires the commit cheat', () => {
    expect(type('commit').fired).toEqual(['commit']);
  });

  it('the AI reply is a git commit', () => {
    expect(replyFor('commit')).toContain('git commit');
  });
});
