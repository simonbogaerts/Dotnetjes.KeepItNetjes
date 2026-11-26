// C12: the run summary on the end overlay (phase 3: a run always ends in a loss or give-up).
import { describe, it, expect } from 'vitest';
import { endTexts } from '../../src/ui/endTexts.js';

const run = { wave: 9, mapName: 'NexiosIT Office', kills: 84, warrantsEarned: 7, cheated: false };

describe('endTexts (run summary)', () => {
  it('title, waves survived, warrants earned and best wave', () => {
    const t = endTexts(run, 12);
    expect(t.title).toBe('The bell has fallen...');
    expect(t.lines).toContain('Survived 8 waves');
    expect(t.lines).toContain('+7 🎫 warrants');
    expect(t.lines).toContain('Best: wave 12');
  });

  it('singular forms', () => {
    const t = endTexts({ ...run, wave: 2, warrantsEarned: 1 }, 2);
    expect(t.lines).toContain('Survived 1 wave');
    expect(t.lines).toContain('+1 🎫 warrant');
  });

  it('given up before the first wave: survived 0 waves, no best line without a best', () => {
    const t = endTexts({ ...run, wave: 0, warrantsEarned: 0 }, 0);
    expect(t.lines).toContain('Survived 0 waves');
    expect(t.lines.some((l) => l.startsWith('Best'))).toBe(false);
  });

  it('an AI-assisted run says it earns no warrants', () => {
    const t = endTexts({ ...run, warrantsEarned: 0, cheated: true }, 12);
    expect(t.lines).toContain('AI-assisted runs earn no warrants');
  });

  it('warrants earned before the cheat are still shown', () => {
    const t = endTexts({ ...run, warrantsEarned: 3, cheated: true }, 12);
    expect(t.lines).toContain('+3 🎫 warrants');
    expect(t.lines).toContain('AI-assisted runs earn no warrants');
  });

  it('no Keep going any more', () => {
    expect('keepGoing' in endTexts(run, 12)).toBe(false);
  });
});
