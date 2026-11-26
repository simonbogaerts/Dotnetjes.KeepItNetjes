// D7: texts and rules for the between-runs screen (pure parts).
import { describe, it, expect } from 'vitest';
import { summaryLine, statRowText, statHint, abilityText, pushHubKey, continueLabel, startLabel, personUnlockText, discountText } from '../../src/meta/hubText.js';
import { freshProgress } from '../../src/meta/progress.js';

describe('hub texts', () => {
  it('summaryLine: last run, or nothing before the first run', () => {
    expect(summaryLine({ wave: 9, mapName: 'NexiosIT Office', kills: 84, warrantsEarned: 7, cheated: false }))
      .toBe('Last run: NexiosIT Office · wave 9 · +7 🎫 · 84 stopped');
    expect(summaryLine(undefined)).toBe('');
    expect(summaryLine(null)).toBe('');
  });

  it('summaryLine says when a run was AI-assisted', () => {
    expect(summaryLine({ wave: 3, mapName: 'Pizza Hut', kills: 12, warrantsEarned: 1, cheated: true }))
      .toBe('Last run: Pizza Hut · wave 3 · +1 🎫 · 12 stopped · 🤖 AI-assisted');
  });

  it('statRowText: pips and the next cost; MAX at level 3', () => {
    const t = statRowText('dev', 'range', 2);
    expect(t).toContain('●●○');
    expect(t).toContain('6');
    expect(statRowText('dev', 'range', 0)).toContain('○○○');
    expect(statRowText('dev', 'range', 0)).toContain('2');
    expect(statRowText('dev', 'range', 3)).toContain('●●●');
    expect(statRowText('dev', 'range', 3)).toContain('MAX');
  });

  it('statHint describes what the next level does', () => {
    expect(statHint('dev', 'range', 0)).toMatch(/range \+10 %/i);
    expect(statHint('tm', 'buff', 0)).toMatch(/1\.65/);
    expect(statHint('dev', 'range', 3)).toMatch(/max/i);
  });

  it('abilityText: unlocked, or its warrant cost', () => {
    const p = { ...freshProgress(), abilities: { sword: true } };
    expect(abilityText('sword', p)).toContain('✔');
    expect(abilityText('coffee', p)).toContain('8');
  });

  it('pushHubKey: blind-typed "jailbreak" (letters only) fires once and empties the buffer', () => {
    let buffer = '';
    let fired = 0;
    for (const key of 'xx jail1break'.split('')) {
      const r = pushHubKey(buffer, key);
      buffer = r.buffer;
      if (r.jailbreak) fired++;
    }
    expect(fired).toBe(1);
    expect(buffer).toBe('');
  });

  it('pushHubKey ignores non-letters and keeps the buffer short', () => {
    let buffer = '';
    for (let i = 0; i < 100; i++) buffer = pushHubKey(buffer, 'a').buffer;
    expect(buffer.length).toBeLessThanOrEqual(20);
    expect(pushHubKey('abc', 'Shift').buffer).toBe('abc');
    expect(pushHubKey('abc', 'B').buffer).toBe('abcb');
  });
});

// Checkpoints, Task 6: continue a saved run from the hub.
describe('hub with a saved checkpoint', () => {
  it('continueLabel', () => {
    expect(continueLabel({ wave: 12 })).toBe('↺ Continue run (wave 12)');
  });

  it('START RUN becomes START NEW RUN while a checkpoint is saved', () => {
    // No map name: the maps still go in order, the button just doesn't tell which one is next.
    expect(startLabel(false)).toBe('▶ START RUN');
    expect(startLabel(true)).toBe('▶ START NEW RUN');
  });
});

describe('office: people unlocks and hiring discount (fixes-02)', () => {
  it('personUnlockText: Developer is always ✔', () => {
    expect(personUnlockText('dev', freshProgress())).toBe('Developer ✔');
  });

  it('personUnlockText: cost when nothing is missing', () => {
    expect(personUnlockText('hr', freshProgress())).toBe('HR (3 🎫)');
  });

  it('personUnlockText: needs lists only the missing people', () => {
    expect(personUnlockText('tm', freshProgress())).toBe('Talent M. (needs HR, Business M.)');
    expect(personUnlockText('tm', { ...freshProgress(), people: { hr: true } })).toBe('Talent M. (needs Business M.)');
    expect(personUnlockText('tm', { ...freshProgress(), people: { hr: true, bm: true } })).toBe('Talent M. (6 🎫)');
  });

  it('personUnlockText: unlocked shows ✔', () => {
    expect(personUnlockText('ceo', { ...freshProgress(), people: { hr: true, bm: true, tm: true, ceo: true } })).toBe('CEO ✔');
  });

  it('discountText: level 0, 1 and max', () => {
    expect(discountText(0)).toBe('Hiring −0 % ○○○ 2🎫');
    expect(discountText(1)).toBe('Hiring −10 % ●○○ 4🎫');
    expect(discountText(3)).toBe('Hiring −30 % ●●● MAX');
  });
});
