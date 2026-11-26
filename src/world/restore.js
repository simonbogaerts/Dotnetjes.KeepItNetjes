// Owner: A — continue a run from a checkpoint (checkpoint spec 5.4). GameScene calls restoreCheckpoint
// once every module exists; the saved checkpoint is deleted when the run continues (used up).
import { restoreState } from '../state.js';
import { loadCheckpoint, clearCheckpoint } from '../meta/checkpoint.js';

// Order: state → waves → perks and paidUpTo (D) → people and cooldowns (B) → tell HUD and shop.
export function restoreCheckpoint(scene, snapshot) {
  const state = scene.gameState;
  restoreState(state, snapshot);
  scene.waves.skipTo(snapshot.wave);
  scene.runProgress.restore(snapshot);
  scene.people.restore(snapshot);
  scene.events.emit('money-changed', state.money);
  scene.events.emit('lives-changed', state.lives);
  scene.events.emit('wave-changed', state.wave);
}

// The saved checkpoint, deleted from storage: a checkpoint is used once. Null when there is none.
export function takeCheckpoint(storage, map = null) {
  const saved = loadCheckpoint(storage, map);
  clearCheckpoint(storage);
  return saved;
}
