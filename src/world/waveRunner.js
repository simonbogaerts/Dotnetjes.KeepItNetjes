// Owner: A — pure wave logic (no Phaser): which enemy to spawn when.
import { ENEMIES } from '../config.js';

// Enemy types of one wave in spawn order, bosses last.
export function buildSchedule(waveDef) {
  const types = waveDef.flatMap(({ type, count }) => Array(count).fill(type));
  return [...types.filter((t) => !ENEMIES[t]?.boss), ...types.filter((t) => ENEMIES[t]?.boss)];
}

export function createWaveRunner(waves, intervalMs) {
  let waveIndex = 0; // number of waves started so far
  let queue = [];
  let sinceLast = 0;
  let spawnedFirst = false;

  const begin = (waveDef) => {
    queue = buildSchedule(waveDef);
    waveIndex++;
    sinceLast = 0;
    spawnedFirst = false;
    return true;
  };

  return {
    // Next wave from the list; false while spawning or when the list is used up.
    start() {
      if (queue.length > 0 || waveIndex >= waves.length) return false;
      return begin(waves[waveIndex]);
    },

    // A given wave (endless mode, after the list); false while spawning.
    startWith(groups) {
      if (queue.length > 0) return false;
      return begin(groups);
    },

    update(delta) {
      if (queue.length === 0) return [];
      if (!spawnedFirst) {
        spawnedFirst = true;
        return [queue.shift()];
      }
      sinceLast += delta;
      const out = [];
      while (queue.length > 0 && sinceLast >= intervalMs) {
        sinceLast -= intervalMs;
        out.push(queue.shift());
      }
      return out;
    },

    // Continue a run (checkpoint): n waves count as played, so the next start()/startWith() plays wave n + 1.
    skipTo(n) {
      waveIndex = n;
      queue = [];
    },

    isSpawning: () => queue.length > 0,
    current: () => waveIndex,
  };
}
