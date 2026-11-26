// Owner: B — people (towers): shooting on their effective fire interval, Talent Manager wine buff.
// Targeting and damage rules live in combat.js, stats in stats.js; this file runs them each frame.
// Shot visuals (projectiles) are drawn by C in src/ui/effects.js on 'tower-shot'.
import { setupPlacement } from './placement.js';
import { setupSelling } from './sell.js';
import { setupVibe } from './vibe.js';
import { shoot, readyToFire } from './combat.js';
import { createAbilityRunner, setupAbilityInput } from './abilityRunner.js';
import { restoreCooldowns } from './restore.js';

// Called once by GameScene. Returns { update(time, delta), restore(snapshot) }.
export function createPeople(scene) {
  const placement = setupPlacement(scene); // listens to 'shop-select', emits 'tower-placed' / 'tower-selected'
  setupSelling(scene, placement); // listens to 'sell-request', emits 'tower-sold'

  // A perk was picked or `vibe code` typed: placed people get their new stats (and range circles) right away.
  scene.events.on('perks-changed', () => placement.refreshStats());
  setupVibe(scene, () => placement.refreshStats());

  // Global aimed abilities: 'ability-select' (C's bar, keys 1 / 2 / 3) → aim → click → 'ability-used'.
  // After setupPlacement, so placement's pointerdown sees scene.aiming before the ability fires.
  const abilities = createAbilityRunner(scene);
  const aim = setupAbilityInput(scene, abilities, placement);

  return {
    // Continue from a checkpoint (A's restoreCheckpoint): people back for free, cooldowns continue.
    restore({ towers = [], cooldownsLeft = {} }) {
      placement.restore(towers);
      restoreCooldowns(scene, cooldownsLeft);
    },
    update(time) {
      placement.update();
      aim.update();
      abilities.update();
      const { towers, enemies } = scene.gameState;
      for (const tower of towers) {
        if (!readyToFire(tower, time)) continue; // also skips the Talent Manager and support people
        const targets = shoot(tower, towers, enemies);
        if (targets.length === 0) continue;
        // Once per shot (not per enemy hit), so an HR area hit plays one sound.
        scene.events.emit('tower-shot', tower, targets[0]);
        tower.lastShot = time;
      }
    },
  };
}
