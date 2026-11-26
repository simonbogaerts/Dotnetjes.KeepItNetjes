// Owner: D — the office's bestiary (fixes-02): every enemy type, how many were stopped over all runs.
// Pure, tested with Vitest.
import { ENEMIES } from '../config.js';

// One row per enemy type in ENEMIES order; never-stopped types stay a mystery ('???').
export function bestiaryRows(progress) {
  return Object.entries(ENEMIES).map(([type, def]) => {
    const count = progress?.bestiary?.[type] ?? 0;
    const seen = count > 0;
    return { type, name: seen ? def.name : '???', count, seen };
  });
}