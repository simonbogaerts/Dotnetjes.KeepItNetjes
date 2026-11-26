// Owner: D — the run-only perks pool (phase 3, spec 5.5). The data lives in config Section D.
import { PERKS } from '../config.js';

export { PERKS };

export const perkById = (id) => PERKS.find((p) => p.id === id);

// n different random perk ids (partial Fisher–Yates over the pool).
export function rollPerks(rng = Math.random, n = 3) {
  const pool = PERKS.map((p) => p.id);
  const k = Math.min(n, pool.length);
  for (let i = 0; i < k; i++) {
    const j = i + Math.min(pool.length - i - 1, Math.floor(rng() * (pool.length - i)));
    [pool[i], pool[j]] = [pool[j], pool[i]];
  }
  return pool.slice(0, k);
}
