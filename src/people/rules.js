// Pure buying rules for people (towers). No Phaser here — tested with Vitest.
import { TOWERS, SELL } from '../config.js';
import { isPersonUnlocked, hirePrice } from '../meta/progress.js';

// Can the player buy a tower of type `key` with `money`, given the towers already placed?
// Order: locked (not unlocked in the office) → limit (CEO, Talent Manager) → money (discounted price).
// Without `progress` (null) nobody is locked and the full price applies.
export function canBuy(key, money, towers, progress = null) {
  const def = TOWERS[key];
  if (!isPersonUnlocked(progress, key)) return { ok: false, reason: 'locked' };
  if (def.limit !== null && towers.filter((t) => t.key === key).length >= def.limit) {
    return { ok: false, reason: 'limit' };
  }
  if (money < hirePrice(key, progress)) {
    return { ok: false, reason: 'money' };
  }
  return { ok: true, reason: null };
}

// Money back when selling: 25 % of what was actually spent (the discounted hire price).
export function sellRefund(tower) {
  return Math.floor(SELL.refundRate * tower.spent);
}
