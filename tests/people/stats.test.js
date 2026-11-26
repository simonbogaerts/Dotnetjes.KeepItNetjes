import { describe, it, expect } from 'vitest';
import { TOWERS, TALENT_BUFF, ENEMIES } from '../../src/config.js';
import { perkById } from '../../src/meta/perks.js';
import { effectiveStats, towerStats, refreshTowerStats } from '../../src/people/stats.js';

// Perk multipliers come from D's data (config Section D), so balancing there doesn't break these tests.
const mult = (id) => perkById(id).mods[0].mult;

describe('effectiveStats', () => {
  it('base values without levels or perks', () => {
    const { range, damage, fireMs } = TOWERS.dev;
    expect(effectiveStats('dev')).toEqual({ range, damage, fireMs, buff: 0 });
  });

  it('speed levels multiply the fire interval by 0.9 each', () => {
    expect(effectiveStats('dev', { speed: 2 }).fireMs).toBeCloseTo(300 * 0.9 * 0.9);
  });

  it('range levels add 10 % each', () => {
    expect(effectiveStats('dev', { range: 3 }).range).toBeCloseTo(110 * 1.3);
  });

  it('damage levels add 15 % each', () => {
    expect(effectiveStats('bm', { damage: 2 }).damage).toBeCloseTo(40 * 1.3);
  });

  it('Talent Manager buff starts at the base buff and grows with levels', () => {
    expect(effectiveStats('tm').buff).toBe(TALENT_BUFF.damageMultiplier);
    expect(effectiveStats('tm', { buff: 1 }).buff).toBeCloseTo(1.65);
  });

  it('a role perk only touches its own role', () => {
    expect(mult('coffee-machine')).toBeLessThan(1);
    expect(effectiveStats('dev', {}, ['coffee-machine']).fireMs).toBeCloseTo(300 * mult('coffee-machine'));
    expect(effectiveStats('hr', {}, ['coffee-machine']).fireMs).toBe(TOWERS.hr.fireMs);
  });

  it("an everyone perk ('*') touches every role, and stacks when picked twice", () => {
    const m = mult('open-plan');
    expect(effectiveStats('hr', {}, ['open-plan', 'open-plan']).range).toBeCloseTo(75 * m * m);
    expect(effectiveStats('ceo', {}, ['open-plan']).range).toBeCloseTo(150 * m);
  });

  it('levels and perks multiply', () => {
    expect(effectiveStats('dev', { range: 1 }, ['open-plan']).range).toBeCloseTo(110 * 1.1 * mult('open-plan'));
  });

  it('perks without mods and unknown ids change nothing', () => {
    expect(effectiveStats('dev', {}, ['bonus', 'wine-tasting', 'nope'])).toEqual(effectiveStats('dev'));
  });

  it('the perk lookup can be injected', () => {
    const perkById = () => ({ mods: [{ role: 'dev', stat: 'damage', mult: 2 }] });
    expect(effectiveStats('dev', {}, ['x'], { perkById }).damage).toBe(16);
  });

  it('vibe gives Developers 4× damage only', () => {
    expect(effectiveStats('dev', {}, [], { vibe: true }).damage).toBe(TOWERS.dev.damage * 4);
    expect(effectiveStats('hr', {}, [], { vibe: true }).damage).toBe(TOWERS.hr.damage);
  });
});

it('a vibe Developer one-shots a 404 Ghost (bug)', () => {
  expect(effectiveStats('dev', {}, [], { vibe: true }).damage).toBeGreaterThanOrEqual(ENEMIES.bug.hp);
});

describe('towerStats (reads gameState)', () => {
  it('uses progress levels, perks and vibe from the state', () => {
    const state = { progress: { levels: { dev: { range: 1 } } }, perks: ['open-plan'], vibe: true };
    const s = towerStats(state, 'dev');
    expect(s.range).toBeCloseTo(110 * 1.1 * mult('open-plan'));
    expect(s.damage).toBe(TOWERS.dev.damage * 4);
  });

  it('missing progress and perks give base stats', () => {
    expect(towerStats({}, 'ceo')).toEqual(effectiveStats('ceo'));
  });
});

describe('refreshTowerStats', () => {
  it('a perk picked while people are placed updates their stats immediately', () => {
    const state = { perks: [], towers: [{ key: 'dev' }, { key: 'hr' }] };
    refreshTowerStats(state);
    expect(state.towers[1].stats.range).toBe(75);

    state.perks.push('open-plan');
    refreshTowerStats(state);
    expect(state.towers[0].stats.range).toBeCloseTo(110 * mult('open-plan'));
    expect(state.towers[1].stats.range).toBeCloseTo(75 * mult('open-plan'));
  });
});
