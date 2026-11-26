import { describe, it, expect } from 'vitest';
import { canBuy, sellRefund } from '../../src/people/rules.js';
import { freshProgress } from '../../src/meta/progress.js';

describe('canBuy', () => {
  it('dev affordable', () => {
    expect(canBuy('dev', 100, [])).toEqual({ ok: true, reason: null });
  });

  it('too expensive', () => {
    expect(canBuy('ceo', 499, [])).toEqual({ ok: false, reason: 'money' });
  });

  it('second CEO blocked', () => {
    expect(canBuy('ceo', 5000, [{ key: 'ceo' }])).toEqual({ ok: false, reason: 'limit' });
  });

  it('second TM blocked even when broke', () => {
    expect(canBuy('tm', 0, [{ key: 'tm' }])).toEqual({ ok: false, reason: 'limit' });
  });

  it('unlimited types', () => {
    expect(canBuy('dev', 1000, [{ key: 'dev' }, { key: 'dev' }, { key: 'dev' }])).toEqual({ ok: true, reason: null });
  });
});

describe('sellRefund', () => {
  it('refunds 25 % of what was spent, rounded down', () => {
    expect(sellRefund({ spent: 100 })).toBe(25);
    expect(sellRefund({ spent: 250 })).toBe(62);
    expect(sellRefund({ spent: 750 })).toBe(187);
  });
});

describe('canBuy with progress (fixes-02: unlocks and discount)', () => {
  it('locked beats money and limit', () => {
    expect(canBuy('ceo', 9999, [{ key: 'ceo' }], freshProgress())).toEqual({ ok: false, reason: 'locked' });
  });

  it('discounted price decides affordability', () => {
    const p = { ...freshProgress(), discount: 3 };
    expect(canBuy('dev', 70, [], p).ok).toBe(true);
    expect(canBuy('dev', 69, [], p)).toEqual({ ok: false, reason: 'money' });
  });

  it('an unlocked person follows the normal rules', () => {
    const p = { ...freshProgress(), people: { hr: true, bm: true, tm: true, ceo: true } };
    expect(canBuy('ceo', 500, [], p)).toEqual({ ok: true, reason: null });
    expect(canBuy('ceo', 9999, [{ key: 'ceo' }], p)).toEqual({ ok: false, reason: 'limit' });
  });

  it('sell refunds 25 % of the discounted price', () => {
    expect(sellRefund({ spent: 70 })).toBe(17);
  });
});