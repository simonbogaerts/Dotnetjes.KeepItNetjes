// Owner: A — elite traits (phase 3, spec 5.4): which enemies of an elite wave get one. Pure.
import { ENEMIES, TRAITS } from '../config.js';

export const TRAIT_IDS = Object.keys(TRAITS); // fast (Urgent), armored (Escalated), splitter (Duplicated)

// One entry per enemy in `types` (same order): a trait id or null. Exactly
// round(share × non-boss count) non-boss enemies get a random trait; bosses never do.
export function rollTraits(types, share, rng = Math.random) {
  const out = types.map(() => null);
  const pool = types.map((t, i) => i).filter((i) => !ENEMIES[types[i]]?.boss);
  const k = Math.round(share * pool.length);
  // Partial Fisher–Yates: the first k of a shuffled pool get a trait.
  for (let i = 0; i < k; i++) {
    const j = i + Math.min(pool.length - i - 1, Math.floor(rng() * (pool.length - i)));
    [pool[i], pool[j]] = [pool[j], pool[i]];
    out[pool[i]] = TRAIT_IDS[Math.min(TRAIT_IDS.length - 1, Math.floor(rng() * TRAIT_IDS.length))];
  }
  return out;
}
