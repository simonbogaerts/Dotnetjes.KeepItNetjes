// Owner: D — meta progress kept between runs (phase 3, spec 5.6 / 5.9): warrants, per-role stat
// levels, unlocked abilities and the best wave. One JSON blob in localStorage under META.storageKey.
// Pure and immutable: every change returns a new progress object. Storage is injectable and every
// access is guarded — missing, blocked or garbage storage means fresh progress, never a crash.
import { META, ABILITIES, TOWERS, ENEMIES } from '../config.js';
import { MAP_ORDER } from '../world/maps/index.js';

const VERSION = 1;
const OLD_BEST_WAVE_KEY = 'keepitnetjes.bestWave'; // round 2

export function freshProgress() {
  return { version: VERSION, warrants: 0, levels: {}, abilities: {}, people: {}, discount: 0, bestiary: {}, bestWave: 0, nextMap: 0 };
}

const nonNegativeInt = (v) => (Number.isInteger(v) && v > 0 ? v : 0);
const isObject = (v) => v !== null && typeof v === 'object' && !Array.isArray(v);

// Warrants paid for levels 1..level of a stat (2, 2+4, 2+4+6).
const paidFor = (level) => META.levelCosts.slice(0, Math.min(META.maxLevel, level)).reduce((a, b) => a + b, 0);

// Keeps only known roles/stats with levels clamped to 0..maxLevel, and known abilities set to true.
// Splash was removed (only HR hits an area): saved splash levels are refunded once and then dropped.
function clean(raw) {
  let refund = 0;
  if (isObject(raw.levels)) {
    for (const saved of Object.values(raw.levels)) if (isObject(saved)) refund += paidFor(nonNegativeInt(saved.splash));
  }
  const levels = {};
  if (isObject(raw.levels)) {
    for (const [role, stats] of Object.entries(META.roleStats)) {
      const saved = raw.levels[role];
      if (!isObject(saved)) continue;
      for (const stat of stats) {
        const level = nonNegativeInt(saved[stat]);
        if (level > 0) (levels[role] ||= {})[stat] = Math.min(META.maxLevel, level);
      }
    }
  }
  const abilities = {};
  if (isObject(raw.abilities)) {
    for (const id of Object.keys(ABILITIES)) if (raw.abilities[id] === true) abilities[id] = true;
  }
  // Next map (maps go in order): an index into MAP_ORDER, anything else -> the first map.
  const nextMap = nonNegativeInt(raw.nextMap) < MAP_ORDER.length ? nonNegativeInt(raw.nextMap) : 0;
  // People: only unlockable keys set to true. Discount: clamped to 0..number of levels.
  const people = {};
  if (isObject(raw.people)) {
    for (const key of Object.keys(META.unlocks)) if (raw.people[key] === true) people[key] = true;
  }
  const discount = Math.min(META.discount.costs.length, nonNegativeInt(raw.discount));
  // Bestiary: kills per known enemy type, positive whole numbers only.
  const bestiary = {};
  if (isObject(raw.bestiary)) {
    for (const type of Object.keys(ENEMIES)) {
      const n = nonNegativeInt(raw.bestiary[type]);
      if (n > 0) bestiary[type] = n;
    }
  }
  return {
    version: VERSION, warrants: nonNegativeInt(raw.warrants) + refund, levels, abilities, people, discount, bestiary,
    bestWave: nonNegativeInt(raw.bestWave), nextMap,
  };
}

function readOldBestWave(storage) {
  try {
    const v = Number.parseInt(storage?.getItem(OLD_BEST_WAVE_KEY), 10);
    return Number.isFinite(v) && v > 0 ? v : 0;
  } catch {
    return 0;
  }
}

export function loadProgress(storage) {
  let text = null;
  try {
    text = storage?.getItem(META.storageKey) ?? null;
  } catch {
    return freshProgress();
  }
  if (text === null) return { ...freshProgress(), bestWave: readOldBestWave(storage) }; // first load: migrate
  try {
    const raw = JSON.parse(text);
    if (!isObject(raw) || raw.version !== VERSION) return freshProgress();
    return clean(raw);
  } catch {
    return freshProgress();
  }
}

export function saveProgress(storage, progress) {
  try {
    storage?.setItem(META.storageKey, JSON.stringify(progress));
  } catch {
    // Storage full or blocked: keep playing, progress just isn't remembered.
  }
}

// Warrants for the next level of a stat that is at `currentLevel`; null when maxed.
export function levelCost(currentLevel) {
  return currentLevel >= META.maxLevel ? null : META.levelCosts[currentLevel];
}

export function buyLevel(progress, role, stat) {
  if (!META.roleStats[role]?.includes(stat)) return { ok: false, reason: 'stat', progress };
  const current = progress.levels[role]?.[stat] ?? 0;
  const cost = levelCost(current);
  if (cost === null) return { ok: false, reason: 'max', progress };
  if (progress.warrants < cost) return { ok: false, reason: 'warrants', progress };
  return {
    ok: true,
    reason: null,
    progress: {
      ...progress,
      warrants: progress.warrants - cost,
      levels: { ...progress.levels, [role]: { ...progress.levels[role], [stat]: current + 1 } },
    },
  };
}

export function unlockAbility(progress, id) {
  if (progress.abilities[id]) return { ok: false, reason: 'owned', progress };
  const cost = ABILITIES[id].unlock;
  if (progress.warrants < cost) return { ok: false, reason: 'warrants', progress };
  return {
    ok: true,
    reason: null,
    progress: { ...progress, warrants: progress.warrants - cost, abilities: { ...progress.abilities, [id]: true } },
  };
}

// Index into MAP_ORDER of the map the next run plays; loops after the last one.
export function advanceMap(progress) {
  return { ...progress, nextMap: ((progress.nextMap ?? 0) + 1) % MAP_ORDER.length };
}

export function addWarrants(progress, n) {
  return { ...progress, warrants: Math.max(0, progress.warrants + n) };
}

// Hidden `jailbreak` in the hub: everything unlocked and maxed, +99 warrants.
export function unlockEverything(progress) {
  const levels = Object.fromEntries(Object.entries(META.roleStats).map(([role, stats]) => [
    role, Object.fromEntries(stats.map((stat) => [stat, META.maxLevel])),
  ]));
  const abilities = Object.fromEntries(Object.keys(ABILITIES).map((id) => [id, true]));
  const people = Object.fromEntries(Object.keys(META.unlocks).map((key) => [key, true]));
  return { ...progress, warrants: progress.warrants + 99, levels, abilities, people, discount: META.discount.costs.length };
}

// ── People unlocks and the hiring discount (fixes-02) ──

// Developer and support people are always hireable; so is everyone when no progress is loaded.
export function isPersonUnlocked(progress, key) {
  if (!progress || !META.unlocks[key]) return true;
  return progress.people?.[key] === true;
}

// Checked in this order: owned (or always unlocked) → needs (missing prerequisites) → warrants.
export function unlockPerson(progress, key) {
  const unlock = META.unlocks[key];
  if (!unlock || progress.people?.[key]) return { ok: false, reason: 'owned', progress };
  if (!unlock.needs.every((k) => progress.people?.[k])) return { ok: false, reason: 'needs', progress };
  if (progress.warrants < unlock.cost) return { ok: false, reason: 'warrants', progress };
  return {
    ok: true,
    reason: null,
    progress: { ...progress, warrants: progress.warrants - unlock.cost, people: { ...progress.people, [key]: true } },
  };
}

export function buyDiscount(progress) {
  const level = progress.discount ?? 0;
  if (level >= META.discount.costs.length) return { ok: false, reason: 'max', progress };
  const cost = META.discount.costs[level];
  if (progress.warrants < cost) return { ok: false, reason: 'warrants', progress };
  return { ok: true, reason: null, progress: { ...progress, warrants: progress.warrants - cost, discount: level + 1 } };
}

// What hiring this person costs in a run after the warrant discount.
export function hirePrice(key, progress) {
  return Math.round(TOWERS[key].price * (1 - META.discount.perLevel * (progress?.discount ?? 0)));
}

// ── Bestiary (fixes-02): kills per enemy type over all runs ──

// Adds this batch of kills per type (immutable).
export function addKills(progress, counts) {
  const bestiary = { ...(progress.bestiary ?? {}) };
  for (const [type, n] of Object.entries(counts)) if (n > 0) bestiary[type] = (bestiary[type] ?? 0) + n;
  return { ...progress, bestiary };
}