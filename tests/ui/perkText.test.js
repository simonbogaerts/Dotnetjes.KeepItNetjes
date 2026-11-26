// C11: perk card texts for the picker.
import { describe, it, expect } from 'vitest';
import { perkCard, warrantToastText } from '../../src/ui/perkText.js';
import { PERKS } from '../../src/config.js';

describe('perk cards', () => {
  it('coffee machine: title and text', () => {
    const card = perkCard('coffee-machine');
    expect(card.title).toBe('Coffee machine');
    expect(card.text).toMatch(/10 %/);
    expect(card.icon).toBe('☕');
  });

  it('every perk in the pool has a card with an icon', () => {
    for (const { id, name } of PERKS) {
      const card = perkCard(id);
      expect(card.title).toBe(name);
      expect(card.text.length).toBeGreaterThan(3);
      expect(card.icon.length).toBeGreaterThan(0);
    }
  });

  it('an unknown perk id throws', () => {
    expect(() => perkCard('nope')).toThrow(/nope/);
  });

  it('warrant toast text', () => {
    expect(warrantToastText(1, 5)).toBe('+1 🎫 warrant (5 in total)');
    expect(warrantToastText(4, 12)).toBe('+4 🎫 warrants — elite bonus! (12 in total)');
  });
});
