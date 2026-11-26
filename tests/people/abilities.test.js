import { describe, it, expect } from 'vitest';
import { ABILITIES } from '../../src/config.js';
import { perkById } from '../../src/meta/perks.js';
import { abilityCost, abilityCooldownMs, canUseAbility, enemiesInRadius } from '../../src/people/abilities.js';

// An enemy that records damage and slows the way Enemy does (lowest factor, longest end).
function fakeEnemy(x, y, hp = 500) {
  const e = {
    x, y, hp, alive: true, slowFactor: 1, slowUntil: 0, hits: [], slows: [],
    takeDamage(d) { e.hits.push(d); e.hp -= d; if (e.hp <= 0) e.alive = false; },
    applySlow(f, ms) { e.slows.push([f, ms]); e.slowFactor = Math.min(e.slowFactor, f); },
  };
  return e;
}

const unlockedState = (extra = {}) => ({
  progress: { abilities: { sword: true, wine: true, coffee: true } },
  perks: [], money: 300, abilityReadyAt: {}, ...extra,
});

describe('abilityCost / abilityCooldownMs', () => {
  it('base price and cooldown without perks', () => {
    expect(abilityCost('sword', [])).toBe(ABILITIES.sword.price);
    expect(abilityCooldownMs('coffee', [])).toBe(ABILITIES.coffee.cooldownMs);
  });

  it('wine-tasting makes abilities 30 % cheaper, rounded down', () => {
    expect(perkById('wine-tasting').abilityCostMult).toBe(0.7);
    expect(abilityCost('sword', ['wine-tasting'])).toBe(42);
    expect(abilityCost('wine', ['wine-tasting'])).toBe(28);
  });

  it('standup cuts cooldowns by 30 %', () => {
    expect(abilityCooldownMs('coffee', ['standup'])).toBe(17500);
  });

  it('the perks stack when picked twice; other perks change nothing', () => {
    expect(abilityCost('coffee', ['wine-tasting', 'wine-tasting'])).toBe(Math.floor(80 * 0.7 * 0.7));
    expect(abilityCost('coffee', ['open-plan', 'bonus'])).toBe(80);
  });
});

describe('canUseAbility', () => {
  it('locked when not unlocked in the progress (or no progress loaded)', () => {
    expect(canUseAbility('coffee', unlockedState({ progress: { abilities: { sword: true } } }), 0)).toEqual({ ok: false, reason: 'locked' });
    expect(canUseAbility('sword', { money: 999, abilityReadyAt: {} }, 0)).toEqual({ ok: false, reason: 'locked' });
  });

  it('on cooldown until abilityReadyAt', () => {
    const state = unlockedState({ abilityReadyAt: { sword: 5000 } });
    expect(canUseAbility('sword', state, 4999)).toEqual({ ok: false, reason: 'cooldown' });
    expect(canUseAbility('sword', state, 5000)).toEqual({ ok: true, reason: null });
  });

  it('money: €1 short is refused, exactly enough is fine', () => {
    expect(canUseAbility('sword', unlockedState({ money: 59 }), 0)).toEqual({ ok: false, reason: 'money' });
    expect(canUseAbility('sword', unlockedState({ money: 60 }), 0)).toEqual({ ok: true, reason: null });
  });

  it('money uses the perk-reduced price', () => {
    expect(canUseAbility('sword', unlockedState({ money: 42, perks: ['wine-tasting'] }), 0).ok).toBe(true);
  });

  it('order: locked before cooldown before money', () => {
    const broke = { progress: { abilities: {} }, money: 0, abilityReadyAt: { sword: 9999 } };
    expect(canUseAbility('sword', broke, 0).reason).toBe('locked');
    broke.progress.abilities.sword = true;
    expect(canUseAbility('sword', broke, 0).reason).toBe('cooldown');
    expect(canUseAbility('sword', broke, 9999).reason).toBe('money');
  });
});

describe('enemiesInRadius', () => {
  it('living enemies within r px of the point (edge included)', () => {
    const inside = fakeEnemy(100, 100);
    const edge = fakeEnemy(164, 100);
    const out = fakeEnemy(165, 100);
    const dead = fakeEnemy(100, 100);
    dead.alive = false;
    expect(enemiesInRadius([inside, edge, out, dead], 100, 100, 64)).toEqual([inside, edge]);
  });
});

// Office darkness (gimmicks plan, Task 2): abilities only hit monsters in the light.
describe('enemiesInRadius in the dark', () => {
  it('skips unlit enemies; a missing lit field counts as lit', () => {
    const lit = fakeEnemy(100, 100);
    const shown = Object.assign(fakeEnemy(110, 100), { lit: true });
    const dark = Object.assign(fakeEnemy(105, 100), { lit: false });
    expect(enemiesInRadius([lit, dark, shown], 100, 100, 64)).toEqual([lit, shown]);
  });
});
