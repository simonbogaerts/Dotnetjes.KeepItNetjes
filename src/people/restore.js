// Owner: B — bring people and ability cooldowns back when a run continues from a checkpoint
// (checkpoint spec 5.4). No money changes hands: the saved money already accounts for every hire.
import { TOWERS, TILE } from '../config.js';
import { isBuildable, tileToWorld } from '../world/map.js';
import { makeSprite } from '../assets.js';
import { towerStats } from './stats.js';
import { isBuffed } from './combat.js';

// Places each saved person ({ key, col, row, spent }) on its tile. Skips unknown people and tiles that are
// not buildable or already taken. Emits 'tower-placed' (tower, { restored: true }) per person (shop limits
// update; C plays no place sound or puff for restored people). Returns the placed towers.
export function restoreTowers(scene, saved) {
  const state = scene.gameState;
  const placed = [];
  for (const { key, col, row, spent } of saved) {
    const def = TOWERS[key];
    if (!def || !isBuildable(scene, col, row)) continue;
    const { x, y } = tileToWorld(col, row);
    const tower = {
      key, def, stats: towerStats(state, key), col, row, x, y,
      lastShot: 0, buffed: false, spent,
      sprite: makeSprite(scene, key, x, y, def.color, TILE).setDepth(500),
    };
    state.towers.push(tower);
    placed.push(tower);
  }
  for (const tower of state.towers) tower.buffed = isBuffed(tower, state.towers);
  for (const tower of placed) scene.events.emit('tower-placed', tower, { restored: true });
  return placed;
}

// Ability cooldowns continue from now (game time): { sword: 3000 } → ready in 3 s of game time.
export function restoreCooldowns(scene, cooldownsLeft = {}) {
  const now = scene.gameTime ?? 0;
  for (const [id, left] of Object.entries(cooldownsLeft)) scene.gameState.abilityReadyAt[id] = now + left;
}
