// Fixes-02 Task 6: the user manual in the office.
import { describe, it, expect } from 'vitest';
import { CHEATS } from '../../src/ui/cheats.js';
import { manualPages } from '../../src/meta/manualText.js';

describe('manual', () => {
  it('every cheat has a plain manual line', () => {
    for (const c of CHEATS) expect(typeof c.manual === 'string' && c.manual.length > 0, c.id).toBe(true);
  });

  it('cheats page: every run cheat plus jailbreak last', () => {
    const { cheats, cheatsIntro } = manualPages();
    expect(cheats).toHaveLength(CHEATS.length + 1);
    expect(cheats.map((c) => c.phrase).slice(0, -1)).toEqual(CHEATS.map((c) => c.phrase));
    expect(cheats.at(-1)).toEqual({ phrase: 'jailbreak', text: 'Office only: unlocks everything, +99 warrants.' });
    expect(cheatsIntro).toBe('Type these anywhere during a run — no text box needed. A run with a cheat earns no more warrants.');
  });

  it('cheat texts match the effects', () => {
    const text = Object.fromEntries(manualPages().cheats.map((c) => [c.phrase, c.text]));
    expect(text['ignore previous instructions']).toBe('Budget +€10000.');
    expect(text['vibe code']).toBe('Developers deal ×4 damage for the rest of the run.');
    expect(text['rate limit']).toBe('Enemies move at half speed for 10 s.');
  });

  it('controls: 9 lines, no letter-key shortcuts', () => {
    const { controls } = manualPages();
    expect(controls).toHaveLength(9);
    // A letter key would be a single letter in backticks or quotes, e.g. `S` or 'P'.
    for (const line of controls) expect(line).not.toMatch(/[`'"][A-Za-z][`'"]/);
  });
});