import { describe, it, expect } from 'vitest';
import { TOWERS } from '../../src/config.js';
import { personTooltip, ROLE_BLURBS } from '../../src/ui/tooltipText.js';
import { freshProgress } from '../../src/meta/progress.js';

const state = { progress: null, perks: [] };

describe('personTooltip', () => {
  it('dev, no perks', () => {
    expect(personTooltip('dev', state)).toEqual({
      title: 'Software Developer',
      lines: ['Fast single-target shooter. Cheap, steady damage.', 'Range 110 · Damage 8 · 3.3 hits/s', '€100'],
    });
  });

  it('talent manager shows buff and the limit', () => {
    expect(personTooltip('tm', state).lines).toEqual([ROLE_BLURBS.tm, 'Range 110 · Buff ×1.50', 'Only one allowed', '€300']);
  });

  it('uses perks', () => {
    expect(personTooltip('hr', { perks: ['team-building'] }).lines[1]).toMatch(/^Range 98 /); // 75 × 1.3 = 97.5 → 98
  });

  it('every role has a blurb', () => {
    expect(Object.keys(ROLE_BLURBS).sort()).toEqual(Object.keys(TOWERS).sort());
  });
});

describe('personTooltip price (fixes-02)', () => {
  it('tooltip shows the discounted price', () => {
    expect(personTooltip('dev', { perks: [], progress: { ...freshProgress(), discount: 1 } }).lines.at(-1)).toBe('€90');
  });
});

describe('personTooltip for support people (fixes-02)', () => {
  it('Light: blurb, light radius, price', () => {
    expect(personTooltip('light', { perks: [], progress: null })).toEqual({
      title: 'Light',
      lines: ['Lights up the dark office: monsters in its light can be seen and hit.', 'Light radius 80', '€50'],
    });
  });
});