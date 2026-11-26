// Owner: D — the saved run snapshot for checkpoints (checkpoint spec 5.3). Pure; storage is injectable
// and every access is guarded: missing, blocked or garbage storage simply means "no checkpoint".
import { CHECKPOINT, TOWERS, ABILITIES } from '../config.js';
import { perkById } from './perks.js';

const VERSION = 1;

const int = (v, min = 0) => (Number.isFinite(v) ? Math.max(min, Math.trunc(v)) : min);
const isObject = (v) => v !== null && typeof v === 'object' && !Array.isArray(v);

// Why a checkpoint can't be set right now, or null when it can. Order: over, wave, perk, money.
// `free` (the `commit` cheat) skips only the price. C's shop button uses the same rule.
export function checkpointRefusal({ over, waveActive, perkPending, money }, { free = false } = {}) {
  if (over) return 'over';
  if (waveActive) return 'wave';
  if (perkPending) return 'perk';
  if (!free && money < CHECKPOINT.price) return 'money';
  return null;
}

// What a checkpoint saves of the running game. `now` = scene.gameTime; `mapId` = scene.map.id.
export function snapshotRun(gameState, now, mapId) {
  const cooldownsLeft = {};
  for (const [id, readyAt] of Object.entries(gameState.abilityReadyAt ?? {})) {
    const left = readyAt - now;
    if (left > 0) cooldownsLeft[id] = left;
  }
  return {
    version: VERSION,
    mapId,
    wave: gameState.wave,
    money: gameState.money,
    lives: gameState.lives,
    kills: gameState.kills ?? 0,
    warrantsEarned: gameState.warrantsEarned ?? 0,
    paidUpTo: gameState.paidUpTo ?? 0,
    perks: [...(gameState.perks ?? [])],
    cheated: Boolean(gameState.cheated),
    immortal: Boolean(gameState.immortal),
    vibe: Boolean(gameState.vibe),
    towers: gameState.towers.map(({ key, col, row, spent }) => ({ key, col, row, spent })),
    cooldownsLeft,
  };
}

// Keeps only what can be restored; `map` (scene.map) also checks that every person's tile is buildable.
function clean(raw, map) {
  const seen = new Set();
  const towers = (Array.isArray(raw.towers) ? raw.towers : []).filter((t) => {
    if (!isObject(t) || !TOWERS[t.key] || !Number.isInteger(t.col) || !Number.isInteger(t.row)) return false;
    if (map && !map.isBuildableCell(t.col, t.row)) return false;
    const cell = `${t.col},${t.row}`;
    if (seen.has(cell)) return false;
    seen.add(cell);
    return true;
  }).map((t) => ({ key: t.key, col: t.col, row: t.row, spent: int(t.spent) }));

  const cooldownsLeft = {};
  if (isObject(raw.cooldownsLeft)) {
    for (const id of Object.keys(ABILITIES)) {
      const left = raw.cooldownsLeft[id];
      if (Number.isFinite(left) && left > 0) cooldownsLeft[id] = left;
    }
  }

  return {
    version: VERSION,
    mapId: typeof raw.mapId === 'string' ? raw.mapId : null,
    wave: int(raw.wave),
    money: Number.isFinite(raw.money) ? Math.trunc(raw.money) : 0, // may be negative (mercedes)
    lives: int(raw.lives, 1),
    kills: int(raw.kills),
    warrantsEarned: int(raw.warrantsEarned),
    paidUpTo: int(raw.paidUpTo),
    perks: (Array.isArray(raw.perks) ? raw.perks : []).filter((id) => perkById(id)),
    cheated: Boolean(raw.cheated),
    immortal: Boolean(raw.immortal),
    vibe: Boolean(raw.vibe),
    towers,
    cooldownsLeft,
  };
}

export function loadCheckpoint(storage, map = null) {
  try {
    const text = storage?.getItem(CHECKPOINT.storageKey);
    if (text === null || text === undefined) return null;
    const raw = JSON.parse(text);
    if (!isObject(raw) || raw.version !== VERSION) return null;
    return clean(raw, map);
  } catch {
    return null;
  }
}

export function saveCheckpoint(storage, snapshot) {
  try {
    storage?.setItem(CHECKPOINT.storageKey, JSON.stringify(snapshot));
  } catch {
    // Storage full or blocked: the checkpoint just isn't kept.
  }
}

export function clearCheckpoint(storage) {
  try {
    storage?.removeItem(CHECKPOINT.storageKey);
  } catch {
    // Nothing to do.
  }
}

// A wave's warrants were paid: remember it in the saved checkpoint, so a continued run neither pays that
// wave again nor loses it from the run's warrant count.
export function markPaid(storage, wave, amount) {
  const saved = loadCheckpoint(storage);
  if (!saved) return;
  saveCheckpoint(storage, { ...saved, paidUpTo: Math.max(saved.paidUpTo, wave), warrantsEarned: saved.warrantsEarned + amount });
}
