// Owner: B — global aimed abilities (phase 3, spec 5.7): pure rules, tested with Vitest.
// C's ability bar (C10) uses canUseAbility / abilityCost / abilityCooldownMs; abilityRunner.js runs them.
import { ABILITIES } from '../config.js';
import { perkById } from '../meta/perks.js';
import { hittable } from './combat.js';

// Product of one perk field over the picked perks (perks stack when picked twice).
const perkProduct = (perkIds, field) => perkIds.reduce((m, id) => m * (perkById(id)?.[field] ?? 1), 1);

// € per use, after `wine-tasting` (rounded down).
export function abilityCost(id, perkIds = []) {
  return Math.floor(ABILITIES[id].price * perkProduct(perkIds, 'abilityCostMult'));
}

// Cooldown in ms of game time, after `standup` (rounded to whole ms).
export function abilityCooldownMs(id, perkIds = []) {
  return Math.round(ABILITIES[id].cooldownMs * perkProduct(perkIds, 'abilityCooldownMult'));
}

// Can the ability be used right now (`now` = scene.gameTime)? Checked in this order: locked → cooldown → money.
export function canUseAbility(id, state, now) {
  if (!state.progress?.abilities?.[id]) return { ok: false, reason: 'locked' };
  if (now < (state.abilityReadyAt?.[id] ?? 0)) return { ok: false, reason: 'cooldown' };
  if (state.money < abilityCost(id, state.perks ?? [])) return { ok: false, reason: 'money' };
  return { ok: true, reason: null };
}

// Living, lit enemies within r px (centre distance) of the point (office darkness: dark ones are missed).
export function enemiesInRadius(enemies, x, y, r) {
  return enemies.filter((e) => hittable(e) && Math.hypot(e.x - x, e.y - y) <= r);
}
