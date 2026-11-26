// Owner: D — texts and small rules for the between-runs screen (HubScene). Pure, tested with Vitest.
import { ABILITIES, META } from '../config.js';
import { levelCost, isPersonUnlocked } from './progress.js';

export const ROLE_NAMES = { dev: 'Developer', hr: 'HR', bm: 'Business M.', tm: 'Talent M.', ceo: 'CEO' };
export const ABILITY_ICONS = { sword: '🗡️', wine: '🍷', coffee: '☕' };

// 'Last run: NexiosIT Office · wave 9 · +7 🎫 · 84 stopped' — '' before the first run.
export function summaryLine(summary) {
  if (!summary) return '';
  const parts = [`Last run: ${summary.mapName}`, `wave ${summary.wave}`, `+${summary.warrantsEarned} 🎫`, `${summary.kills} stopped`];
  if (summary.cheated) parts.push('🤖 AI-assisted');
  return parts.join(' · ');
}

// Checkpoints: the hub's Continue button, and the start button's label while a checkpoint is saved.
export const continueLabel = (snapshot) => `↺ Continue run (wave ${snapshot.wave})`;
// No map name on the button: maps still go in order (pizzeria, garage, office), it's just a surprise.
export const startLabel = (hasCheckpoint) => `▶ START ${hasCheckpoint ? 'NEW ' : ''}RUN`;

const pips = (level) => '●'.repeat(level) + '○'.repeat(META.maxLevel - level);

// 'range ●●○ 6🎫' (cost of the next level) or 'range ●●● MAX'.
export function statRowText(role, stat, level) {
  const cost = levelCost(level);
  return `${stat} ${pips(level)} ${cost === null ? 'MAX' : `${cost}🎫`}`;
}

// What buying the next level does (spec 5.6). Shown when hovering a stat.
export function statHint(role, stat, level) {
  if (level >= META.maxLevel) return `${ROLE_NAMES[role]} ${stat}: maxed out`;
  const next = level + 1;
  const effect = {
    speed: 'fires 10 % faster (attack interval ×0.9)',
    range: 'range +10 %',
    damage: 'damage +15 %',
    buff: `served wine buff ×${(1.5 + 0.15 * next).toFixed(2)}`,
  }[stat];
  return `${ROLE_NAMES[role]} level ${next}: ${effect} — ${levelCost(level)} 🎫`;
}

// '🗡️ Sword ✔' when unlocked, otherwise '☕ Coffee break (8 🎫)'.
export function abilityText(id, progress) {
  const { name, unlock } = ABILITIES[id];
  return progress.abilities[id] ? `${ABILITY_ICONS[id]} ${name} ✔` : `${ABILITY_ICONS[id]} ${name} (${unlock} 🎫)`;
}

// 'Developer ✔' / 'HR (3 🎫)' / 'Talent M. (needs HR, Business M.)' — needs lists only the missing people.
export function personUnlockText(key, progress) {
  const name = ROLE_NAMES[key];
  const unlock = META.unlocks[key];
  if (isPersonUnlocked(progress, key)) return `${name} ✔`;
  const missing = unlock.needs.filter((k) => !isPersonUnlocked(progress, k));
  return missing.length ? `${name} (needs ${missing.map((k) => ROLE_NAMES[k]).join(', ')})` : `${name} (${unlock.cost} 🎫)`;
}

// 'Hiring −10 % ●○○ 4🎫' (cost of the next level) or 'Hiring −30 % ●●● MAX'.
export function discountText(level) {
  const { costs, perLevel } = META.discount;
  const pct = Math.round(level * perLevel * 100);
  const dots = '●'.repeat(level) + '○'.repeat(costs.length - level);
  return `Hiring −${pct} % ${dots} ${level >= costs.length ? 'MAX' : `${costs[level]}🎫`}`;
}

const SECRET = 'jailbreak';

// Blind typing in the hub: letters only, rolling buffer; fires once when it ends with `jailbreak`.
export function pushHubKey(buffer, key) {
  if (typeof key !== 'string' || !/^[a-z]$/i.test(key)) return { buffer, jailbreak: false };
  const next = (buffer + key.toLowerCase()).slice(-20);
  if (next.endsWith(SECRET)) return { buffer: '', jailbreak: true };
  return { buffer: next, jailbreak: false };
}
