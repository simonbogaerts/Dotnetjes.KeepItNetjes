import { describe, it, expect } from 'vitest';
import { sfxForEvent } from '../src/soundRules.js';

describe('sfxForEvent', () => {
  it('placing a person', () => {
    expect(sfxForEvent('tower-placed', { key: 'dev' })).toBe('place');
  });

  it('each person has its own fire sound', () => {
    for (const key of ['dev', 'hr', 'bm', 'ceo']) {
      expect(sfxForEvent('tower-shot', { key }, {})).toBe(`shoot-${key}`);
    }
  });

  it('each monster has its own death sound', () => {
    for (const type of ['bug', 'ticket', 'legacy', 'deadline']) {
      expect(sfxForEvent('enemy-killed', { type })).toBe(`die-${type}`);
    }
  });

  it('selling a person', () => {
    expect(sfxForEvent('tower-sold', { key: 'dev' }, 62)).toBe('sell');
  });

  it('a monster at the bell rings it', () => {
    expect(sfxForEvent('enemy-leaked', { type: 'bug' })).toBe('bell');
  });

  it('win and lose', () => {
    expect(sfxForEvent('game-over', { won: true })).toBe('win');
    expect(sfxForEvent('game-over', { won: false })).toBe('lose');
  });

  it('upgrades are silent', () => {
    expect(sfxForEvent('tower-upgraded', { key: 'dev' }, 'sword')).toBeNull();
  });

  it('phase 3: abilities, perk pick, warrants, elite wave', () => {
    expect(sfxForEvent('ability-used', 'sword', 10, 20)).toBe('sword');
    expect(sfxForEvent('ability-used', 'wine', 10, 20)).toBe('wine');
    expect(sfxForEvent('ability-used', 'coffee', 10, 20)).toBe('coffee');
    expect(sfxForEvent('perk-pick', 'bonus')).toBe('perk');
    expect(sfxForEvent('warrants-earned', 1, 5)).toBe('warrant');
    expect(sfxForEvent('next-wave', { elite: true })).toBe('elite');
    expect(sfxForEvent('next-wave', { elite: false })).toBeNull();
    expect(sfxForEvent('next-wave')).toBeNull();
  });

  it('phase 3 game over is always the lose sound', () => {
    expect(sfxForEvent('game-over', { wave: 7, mapName: 'Pizza Hut', kills: 3, warrantsEarned: 1, cheated: false })).toBe('lose');
  });
});
