// D5: the run-only perks pool (spec 5.5).
import { describe, it, expect } from 'vitest';
import { PERKS, perkById, rollPerks } from '../../src/meta/perks.js';

const SPEC_IDS = ['coffee-machine', 'team-building', 'quarterly-targets', 'corner-office', 'open-plan',
  'overtime', 'pizza-friday', 'bonus', 'wine-tasting', 'standup'];

describe('perks pool', () => {
  it('has every perk from the spec, each with a name, text and mods', () => {
    expect(PERKS.map((p) => p.id).sort()).toEqual([...SPEC_IDS].sort());
    for (const p of PERKS) {
      expect(typeof p.name).toBe('string');
      expect(typeof p.text).toBe('string');
      expect(Array.isArray(p.mods)).toBe(true);
    }
  });

  it('perk effects match the spec', () => {
    expect(perkById('coffee-machine')).toMatchObject({ text: 'Developers fire 10 % faster', mods: [{ role: 'dev', stat: 'fireMs', mult: 0.9 }] });
    expect(perkById('team-building').mods).toEqual([{ role: 'hr', stat: 'range', mult: 1.3 }]);
    expect(perkById('quarterly-targets').mods).toEqual([{ role: 'bm', stat: 'damage', mult: 1.5 }]);
    expect(perkById('corner-office').mods).toEqual([{ role: 'ceo', stat: 'range', mult: 1.25 }]);
    expect(perkById('open-plan').mods).toEqual([{ role: '*', stat: 'range', mult: 1.1 }]);
    expect(perkById('overtime').mods).toEqual([{ role: '*', stat: 'fireMs', mult: 0.9 }]);
    expect(perkById('pizza-friday')).toMatchObject({ mods: [], lives: 2 });
    expect(perkById('bonus')).toMatchObject({ mods: [], money: 150 });
    expect(perkById('wine-tasting')).toMatchObject({ mods: [], abilityCostMult: 0.7 });
    expect(perkById('standup')).toMatchObject({ mods: [], abilityCooldownMult: 0.7 });
  });

  it('perkById of an unknown id is undefined', () => {
    expect(perkById('nope')).toBeUndefined();
  });

  it('rollPerks gives 3 different valid ids for any rng', () => {
    for (const r of [0, 0.5, 0.999]) {
      const ids = rollPerks(() => r);
      expect(ids).toHaveLength(3);
      expect(new Set(ids).size).toBe(3);
      expect(ids.every((id) => SPEC_IDS.includes(id))).toBe(true);
    }
    let k = 0;
    const seq = [0.1, 0.9, 0.4, 0.4, 0.4];
    expect(new Set(rollPerks(() => seq[k++ % seq.length], 3)).size).toBe(3);
  });

  it('rollPerks never asks for more perks than exist', () => {
    expect(rollPerks(() => 0, 99)).toHaveLength(SPEC_IDS.length);
  });
});
