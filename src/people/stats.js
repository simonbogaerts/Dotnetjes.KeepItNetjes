// Owner: B — effective stats of a person: base × permanent levels × run perks (× vibe). Pure, tested with Vitest.
// Combat reads tower.stats (set on placement, recomputed when perks change), never TOWERS[key] directly.
import { TOWERS, TALENT_BUFF, STATS, VIBE } from '../config.js';
import { perkById as defaultPerkById } from '../meta/perks.js';

// Perk mods: { role (a TOWERS key, or '*' = everyone), stat, mult }. Unknown ids / stats change nothing.
const MOD_STATS = ['range', 'damage', 'fireMs', 'buff'];
const forRole = (role, key) => role === '*' || role === key;

export function effectiveStats(key, levels = {}, perkIds = [], { vibe = false, perkById = defaultPerkById } = {}) {
  const def = TOWERS[key];
  const lvl = (stat) => levels[stat] ?? 0;

  const stats = {
    range: def.range * (1 + STATS.range.mult * lvl('range')),
    damage: def.damage * (1 + STATS.damage.mult * lvl('damage')),
    fireMs: def.fireMs * STATS.speed.fireMsMult ** lvl('speed'),
    buff: key === 'tm' ? TALENT_BUFF.damageMultiplier + STATS.buff.add * lvl('buff') : 0,
  };

  for (const id of perkIds) {
    for (const mod of perkById(id)?.mods ?? []) {
      if (forRole(mod.role, key) && MOD_STATS.includes(mod.stat)) stats[mod.stat] *= mod.mult;
    }
  }

  if (vibe && key === 'dev') stats.damage *= VIBE.devDamageMultiplier;
  return stats;
}

// The stats for a person of this role in the current run (progress and perks may not be loaded yet).
export function towerStats(state, key, options = {}) {
  return effectiveStats(key, state.progress?.levels?.[key] ?? {}, state.perks ?? [], {
    ...options,
    vibe: Boolean(state.vibe),
  });
}

// Perks (or vibe) changed: every placed person gets fresh stats right away.
export function refreshTowerStats(state, options = {}) {
  for (const tower of state.towers) tower.stats = towerStats(state, tower.key, options);
}
