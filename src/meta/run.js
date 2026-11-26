// Owner: D — run progress (phase 3, spec 5.4 / 5.5): warrants for every cleared wave, saved right away
// (closing the tab loses nothing), and a pick-1-of-3 perk offer after every 5th wave (META.perkEvery).
// Registered by GameScene BEFORE C's shop, so perkPending is already set when the shop refreshes.
import { ELITE, META, CHECKPOINT } from '../config.js';
import { loadProgress, saveProgress, addWarrants, addKills } from './progress.js';
import { perkById, rollPerks } from './perks.js';
import { browserStorage } from '../world/bestWave.js';
import { checkpointRefusal, snapshotRun, saveCheckpoint, markPaid } from './checkpoint.js';

export function createRunProgress(scene) {
  const { gameState } = scene;
  gameState.progress = loadProgress(browserStorage());
  gameState.bestWave = gameState.progress.bestWave;
  gameState.perks = [];
  gameState.paidUpTo = 0; // highest wave whose warrants were paid this run (checkpoints: never twice)
  let offered = [];

  // Checkpoint: `checkpoint-set` (shop button, €CHECKPOINT.price) or the `commit` cheat (free).
  function setCheckpoint({ free = false } = {}) {
    const reason = checkpointRefusal(gameState, { free });
    if (reason) {
      scene.events.emit('checkpoint-refused', reason);
      return;
    }
    if (!free) gameState.trySpend(CHECKPOINT.price);
    // The run is saved as it is now (after paying); continuing rebuilds exactly this.
    saveCheckpoint(browserStorage(), snapshotRun(gameState, scene.gameTime ?? 0, scene.map?.id ?? gameState.mapId));
    scene.events.emit('checkpoint-saved', gameState.wave);
  }

  scene.events.on('checkpoint-set', () => setCheckpoint());
  scene.events.on('cheat-activated', (id) => {
    if (id !== 'commit') return;
    // A's cheat handler sets `cheated` too, but runs after this one: the snapshot must already carry it,
    // otherwise continuing would turn an AI-assisted run clean again.
    if (!checkpointRefusal(gameState, { free: true })) gameState.cheated = true;
    setCheckpoint({ free: true });
  });

  // Bestiary: add this run's new kills (killsByType − what was already saved) on every cleared wave and at
  // game over — also in a cheated run (kills are not a reward). After continuing from a checkpoint,
  // killsByType starts empty again, so kills saved before the checkpoint aren't counted twice.
  let savedKills = {};
  function saveKills() {
    const counts = gameState.killsByType ?? {};
    const fresh = Object.fromEntries(Object.entries(counts).map(([type, n]) => [type, n - (savedKills[type] ?? 0)]));
    if (!Object.values(fresh).some((n) => n > 0)) return;
    gameState.progress = addKills(gameState.progress, fresh);
    saveProgress(browserStorage(), gameState.progress);
    savedKills = { ...counts };
  }
  scene.events.on('game-over', saveKills);

  scene.events.on('wave-cleared', (n, { elite = false } = {}) => {
    saveKills();
    // Warrants: none once the run is AI-assisted (warrants earned before the cheat stay), and none for a
    // wave this run already paid (after continuing from a checkpoint).
    if (!gameState.cheated && n > gameState.paidUpTo) {
      const amount = META.warrantsPerWave + (elite ? ELITE.warrantsBonus : 0);
      const progress = addWarrants(gameState.progress, amount);
      progress.bestWave = Math.max(progress.bestWave, n);
      gameState.progress = progress;
      gameState.bestWave = progress.bestWave;
      gameState.warrantsEarned += amount;
      saveProgress(browserStorage(), progress);
      gameState.paidUpTo = n;
      markPaid(browserStorage(), n, amount); // keeps a saved checkpoint in step (no-op without one)
      scene.events.emit('warrants-earned', amount, progress.warrants);
    }
    if (gameState.over) return;
    // Only every 5th wave: on other waves perkPending stays false, so Next wave unlocks right away.
    if (n % META.perkEvery !== 0) return;
    offered = rollPerks(scene.rng ?? Math.random);
    gameState.perkPending = true;
    // emit() returns false when nobody listens: no perk picker on screen yet (C11), so don't
    // block Next wave on a choice the player can't make.
    if (!scene.events.emit('perk-offer', offered)) gameState.perkPending = false;
  });

  scene.events.on('perk-pick', (id) => {
    if (!gameState.perkPending || !offered.includes(id)) return;
    const perk = perkById(id);
    gameState.perks.push(id);
    if (perk.lives) {
      gameState.lives += perk.lives;
      scene.events.emit('lives-changed', gameState.lives);
    }
    if (perk.money) gameState.earn(perk.money);
    gameState.perkPending = false;
    offered = [];
    scene.events.emit('perks-changed', [...gameState.perks]);
  });

  return {
    // Continue from a checkpoint (A's restoreCheckpoint calls this): perks are assigned directly, never via
    // perk-pick, so Pizza Friday / Year-end bonus aren't paid again (the saved lives and money include them).
    restore(snapshot) {
      gameState.perks = [...snapshot.perks];
      gameState.paidUpTo = snapshot.paidUpTo;
      scene.events.emit('perks-changed', [...gameState.perks]);
    },
  };
}
