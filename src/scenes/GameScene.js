// Owner: A — wires every part together. Keep logic in the modules, not here.
import Phaser from 'phaser';
import { createState } from '../state.js';
import { drawMap } from '../world/map.js';
import { updateEnemies } from '../world/enemies.js';
import { createWaves } from '../world/waves.js';
import { createPeople } from '../people/towers.js';
import { preloadAssets } from '../assets.js';
import { createHud } from '../ui/hud.js';
import { createShop } from '../ui/shop.js';
import { createOverlays } from '../ui/overlays.js';
import { createEffects } from '../ui/effects.js';
import { createCheatInput } from '../ui/cheatInput.js';
import { initSound } from '../sound.js';
import { clearGameListeners } from '../gameEvents.js';
import { createClock } from '../world/clock.js';
import { createCheatEffects } from '../world/cheatEffects.js';
import { loadMap } from '../world/mapLoader.js';
import { createLighting } from '../world/darkness.js';
import { MAPS, MAP_ORDER } from '../world/maps/index.js';
import { createCamera } from '../display/camera.js';
import { pinNew } from '../display/pin.js';
import { createRunProgress } from '../meta/run.js';
import { clearCheckpoint } from '../meta/checkpoint.js';
import { browserStorage } from '../world/bestWave.js';
import { restoreCheckpoint } from '../world/restore.js';

export default class GameScene extends Phaser.Scene {
  constructor() {
    super('GameScene');
  }

  preload() {
    preloadAssets(this); // C
  }

  create() {
    // On restart, drop the previous game's listeners before the new modules register theirs.
    this.events.once('shutdown', () => clearGameListeners(this.events));

    // Game clock: fresh on every (re)start, so speed always starts at 1x.
    this.clock = createClock();
    this.gameSpeed = this.clock.speed;
    this.gameTime = this.clock.time;
    this.events.on('speed-toggle', () => {
      this.gameSpeed = this.clock.toggle();
      this.events.emit('speed-changed', this.gameSpeed);
    });

    // Order matters (phase-3 overview "Listener order"): e.g. D's run progress handles 'wave-cleared'
    // before C's shop refreshes, and the cheat effects set gameState.cheated before C's HUD redraws.
    // Continuing from a checkpoint ({ checkpoint }): it is used up now, so dying again can't reuse it.
    const checkpoint = this.sys.settings.data?.checkpoint ?? null;
    if (checkpoint) clearCheckpoint(browserStorage());
    const state = createState(this); // A
    // The run's map: the checkpoint's, else the { mapId } the hub passes (maps in order), else the first map.
    const mapId = checkpoint?.mapId ?? this.sys.settings.data?.mapId;
    this.map = loadMap(MAPS[mapId] ?? MAPS[MAP_ORDER[0]]); // A
    state.mapId = this.map.id;
    drawMap(this); // A
    this.lighting = createLighting(this); // A: office darkness (always lit on other maps)
    createCamera(this); // D
    this.runProgress = createRunProgress(this); // D
    this.waves = createWaves(this); // A
    this.people = createPeople(this); // B
    this.cheats = createCheatEffects(this); // A
    // UI is pinned to the screen (doesn't scroll with the camera). C's effects are world objects
    // (projectiles, puffs, damage numbers) and scroll with the map, so they are not pinned (spec 5.3).
    pinNew(this, () => {
      createHud(this); // C
      createShop(this); // C
    });
    createEffects(this); // C
    pinNew(this, () => {
      createOverlays(this); // C
    });
    initSound(this); // C
    pinNew(this, () => {
      createCheatInput(this); // C (AI toast)
    });
    // Last: every listener (HUD, shop, sound) exists, so the restored run shows up everywhere.
    if (checkpoint) restoreCheckpoint(this, checkpoint); // A
    // No letter-key shortcuts: cheat phrases are typed blind. Arrows, 1 2 3 and Esc are allowed (phase 3).
  }

  update(time, delta) {
    if (this.gameState.over) return; // game time is frozen while the game is over
    const d = this.clock.advance(delta);
    this.gameTime = this.clock.time;
    this.lighting.update(d); // A: lamp flicker on game time, before enemies read the light
    updateEnemies(this, d); // A
    this.waves.update(this.gameTime, d); // A
    this.cheats.update(d); // A: fake bugs, Mercedes cars
    this.people.update(this.gameTime, d); // B: fire rate follows game time
  }
}
