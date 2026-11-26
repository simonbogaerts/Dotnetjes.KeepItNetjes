// Owner: A — waves of a run (phase 3): waves 1–4 from the fixed list, then generated waves forever.
// From wave 5 the player chooses Normal (pays a gold bonus) or Elite (double HP, extra warrants).
import { WAVES, FIXED_WAVES, SPAWN_INTERVAL_MS, GOLD, ELITE } from '../config.js';
import { spawnEnemy } from './enemies.js';
import { createWaveRunner } from './waveRunner.js';
import { generateWave } from './endless.js';
import { buildSchedule } from './waveRunner.js';
import { rollTraits } from './traits.js';

// Gold for clearing normal wave n (waves 1–4 count as normal).
export const goldBonus = (n) => GOLD.base + GOLD.perWave * n;

export function createWaves(scene) {
  const { gameState } = scene;
  const runner = createWaveRunner(WAVES.slice(0, FIXED_WAVES), SPAWN_INTERVAL_MS);
  let waveRunning = false;
  let hpMultiplier = 1;
  let traitQueue = []; // one trait (or null) per enemy of the running wave, in spawn order

  // Next wave (shop buttons: { elite } from wave 5) only between waves and after the perk pick.
  scene.events.on('next-wave', ({ elite = false } = {}) => {
    if (gameState.over || waveRunning || gameState.enemies.length > 0 || gameState.perkPending) return;
    const n = runner.current() + 1;
    const isElite = n > FIXED_WAVES && Boolean(elite);
    let started;
    traitQueue = [];
    if (n <= FIXED_WAVES) {
      hpMultiplier = 1;
      started = runner.start();
    } else {
      const wave = generateWave(n);
      hpMultiplier = wave.hpMultiplier * (isElite ? ELITE.hpMultiplier : 1);
      started = runner.startWith(wave.groups);
      if (started && isElite) {
        traitQueue = rollTraits(buildSchedule(wave.groups), ELITE.traitShare, scene.rng ?? Math.random);
      }
    }
    if (!started) return;
    waveRunning = true;
    gameState.elite = isElite;
    gameState.waveActive = true;
    gameState.setWave(runner.current());
  });

  // Give up (shop button): ends the run like losing all lives.
  scene.events.on('give-up', () => gameState.endGame());

  function waveCleared(n) {
    const { elite } = gameState;
    gameState.elite = false;
    if (!elite) gameState.earn(goldBonus(n));
    scene.events.emit('wave-cleared', n, { elite });
  }

  return {
    // Continue a run from a checkpoint saved after wave n: the next wave is n + 1.
    skipTo(n) {
      runner.skipTo(n);
    },

    update(time, delta) {
      if (!waveRunning || gameState.over) return;
      runner.update(delta).forEach((type) => spawnEnemy(scene, type, { hpMultiplier, trait: traitQueue.shift() ?? null }));

      if (!runner.isSpawning() && gameState.enemies.length === 0) {
        waveRunning = false;
        gameState.waveActive = false; // before wave-cleared, so Sell is open again for its listeners
        waveCleared(runner.current());
      }
    },
  };
}
