// Owner: A — single source of game state for one run. Other modules read it via scene.gameState.
// Phase 3: a run is endless from the start and only ends by losing (or giving up); every run starts
// with the same money and lives.
import { ECONOMY } from './config.js';
import { browserStorage, loadBest } from './world/bestWave.js';
import { loadCheckpoint } from './meta/checkpoint.js';

export function createState(scene) {
  const emit = (event, value) => scene.events.emit(event, value);

  const state = {
    mapId: scene.sys?.settings?.data?.mapId ?? 'pizzeria', // GameScene loads the same default
    money: ECONOMY.startMoney,
    lives: ECONOMY.lives,
    wave: 0,
    towers: [],
    enemies: [],
    over: false,
    waveActive: false, // true from wave start until it is cleared (B's Sell is locked meanwhile)
    endless: true, // always (HUD shows ∞)
    elite: false, // true while an elite wave runs
    kills: 0, // real enemies killed this run (fakes don't count)
    killsByType: {}, // the same kills per enemy type, for the office's bestiary (fixes-02)
    cheated: false, // true after any AI cheat code
    immortal: false, // `achieve agi` cheat: lives never drop below 1
    bestWave: loadBest(browserStorage()), // shown on the end overlay; D's progress store takes this over
    // Filled by D (run progress), B (abilities):
    warrantsEarned: 0,
    perks: [],
    perkPending: false, // true from wave-cleared until a perk is picked; Next wave waits for it
    abilityReadyAt: {},

    trySpend(amount) {
      if (state.money < amount) return false;
      state.money -= amount;
      emit('money-changed', state.money);
      return true;
    },

    earn(amount) {
      state.money += amount;
      emit('money-changed', state.money);
    },

    // Any amount, also negative (the `mercedes` cheat).
    setMoney(value) {
      state.money = value;
      emit('money-changed', state.money);
    },

    loseLife(n = 1) {
      if (state.over) return;
      state.lives = Math.max(state.immortal ? 1 : 0, state.lives - n);
      emit('lives-changed', state.lives);
      if (state.lives === 0) state.endGame();
    },

    setWave(n) {
      state.wave = n;
      emit('wave-changed', n);
    },

    // The run is over (lost or given up): exactly one game-over with the run summary.
    endGame() {
      if (state.over) return;
      state.over = true;
      emit('game-over', {
        wave: state.wave,
        mapName: scene.map?.name ?? state.mapId,
        kills: state.kills,
        warrantsEarned: state.warrantsEarned,
        cheated: state.cheated,
        checkpoint: checkpointWave(), // C's end overlay offers "Continue from wave N"
      });
    },
  };

  scene.gameState = state;
  return state;
}

// { wave } of the saved checkpoint, or null.
function checkpointWave() {
  const saved = loadCheckpoint(browserStorage());
  return saved ? { wave: saved.wave } : null;
}

// Continue a run (checkpoint spec 5.4): the run's numbers and flags from a snapshot. No events; the caller
// (world/restore.js) tells HUD and shop once everything is back.
export function restoreState(gameState, snapshot) {
  for (const key of ['wave', 'money', 'lives', 'kills', 'warrantsEarned', 'cheated', 'immortal', 'vibe']) {
    gameState[key] = snapshot[key];
  }
}
