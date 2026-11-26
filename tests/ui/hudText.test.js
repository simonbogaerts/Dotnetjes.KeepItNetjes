import { describe, it, expect } from 'vitest';
import { formatHud, formatMoney, hudLines, sellButtonState } from '../../src/ui/hudText.js';
import { sellRefund } from '../../src/people/rules.js';

const base = { money: 1500, lives: 10, wave: 2, totalWaves: 5 };

describe('formatHud', () => {
  it('plain game', () => {
    expect(formatHud(base)).toBe('Budget: €1500   Lives: 10   Wave: 2/5');
  });

  it('negative money puts the minus before the euro sign', () => {
    expect(formatHud({ ...base, money: -500 }).startsWith('Budget: -€500')).toBe(true);
    expect(formatMoney(-500)).toBe('-€500');
  });

  it('endless mode shows the wave with ∞ instead of /5', () => {
    const text = formatHud({ ...base, endless: true, wave: 7 });
    expect(text).toContain('Wave: 7 ∞');
    expect(text).not.toContain('/5');
  });

  it('after a cheat it ends with the AI-assisted tag', () => {
    expect(formatHud({ ...base, cheated: true }).endsWith('🤖 AI-assisted')).toBe(true);
  });

  it('hudLines gives one line per item for the side panel', () => {
    expect(hudLines(base)).toEqual(['Budget: €1500', 'Lives: 10', 'Wave: 2/5']);
    expect(hudLines({ ...base, cheated: true })).toHaveLength(4);
  });
});

describe('sellButtonState', () => {
  const dev = { key: 'dev', spent: 250 };

  it('hidden when nothing is selected', () => {
    expect(sellButtonState(null, { waveActive: false }).visible).toBe(false);
  });

  it('shows the refund between waves', () => {
    expect(sellButtonState(dev, { waveActive: false })).toEqual({
      visible: true, enabled: true, label: `Sell €${sellRefund(dev)}`,
    });
    expect(sellRefund(dev)).toBe(62);
  });

  it('disabled during a wave', () => {
    expect(sellButtonState(dev, { waveActive: true }).enabled).toBe(false);
  });

  it('disabled after game over', () => {
    expect(sellButtonState(dev, { waveActive: false, over: true }).enabled).toBe(false);
  });
});

describe('hudLines (phase 3)', () => {
  it('shows the warrants earned this run', () => {
    expect(hudLines({ money: 300, lives: 10, wave: 3, endless: true, warrantsEarned: 3 })).toContain('🎫 +3 this run');
    expect(hudLines({ money: 300, lives: 10, wave: 0, endless: true, warrantsEarned: 0 })).toContain('🎫 +0 this run');
  });

  it('wave is shown endless, warrants before the AI tag', () => {
    expect(hudLines({ money: 300, lives: 10, wave: 6, endless: true, warrantsEarned: 2, cheated: true }))
      .toEqual(['Budget: €300', 'Lives: 10', 'Wave: 6 ∞', '🎫 +2 this run', '🤖 AI-assisted']);
  });
});
