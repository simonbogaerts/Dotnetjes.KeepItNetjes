// Owner: B — the `vibe code` cheat (phase 3, spec 5.10): Developers deal ×4 damage for the rest of the run
// (VIBE in config, enough to one-shot a 404 Ghost). The multiplier itself lives in effectiveStats (stats.js); this only switches gameState.vibe on and refreshes stats.
import { refreshTowerStats } from './stats.js';

// `refresh` recomputes every placed person's stats (placement passes one that also redraws range circles).
export function setupVibe(scene, refresh = () => refreshTowerStats(scene.gameState)) {
  scene.events.on('cheat-activated', (id) => {
    const state = scene.gameState;
    if (id !== 'vibe' || state.over) return;
    state.vibe = true;
    refresh();
  });
}
