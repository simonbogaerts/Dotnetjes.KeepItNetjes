// Owner: B — placing people on the grid and selecting them.
// Rules live in rules.js / combat.js; this file only wires input, visuals and events.
import { TOWERS, TILE, MAP_WIDTH, MAP_HEIGHT } from '../config.js';
import { isBuildable, worldToTile, tileToWorld } from '../world/map.js';
import { makeSprite } from '../assets.js';
import { canBuy } from './rules.js';
import { hirePrice, isPersonUnlocked } from '../meta/progress.js';
import { isBuffed } from './combat.js';
import { towerStats, refreshTowerStats } from './stats.js';
import { restoreTowers } from './restore.js';

// Screen position: everything right of the map view is the shop panel (pinned, never scrolls).
const onMap = (p) => p.x < MAP_WIDTH && p.y < MAP_HEIGHT;
const OK_COLOR = 0x33cc33;
const BAD_COLOR = 0xff3333;

export function setupPlacement(scene) {
  const state = scene.gameState;
  let placing = null; // tower key while in placement mode
  let ghost = null; // { sprite, marker, range }
  let selectionRing = null;
  const wineIcons = new Map(); // tower -> icon GameObject

  scene.input.mouse?.disableContextMenu();

  // The map tile under the pointer, in world space (the camera scrolls over big maps). Recomputed from the
  // screen position each time, so it is right even when the camera scrolled without the mouse moving.
  const tileUnder = (pointer) => {
    const { x, y } = scene.cameras.main.getWorldPoint(pointer.x, pointer.y);
    return worldToTile(x, y);
  };

  const canPlaceAt = (col, row) =>
    isBuildable(scene, col, row) && canBuy(placing, state.money, state.towers, state.progress).ok;

  function clearGhost() {
    if (!ghost) return;
    ghost.sprite.destroy();
    ghost.marker.destroy();
    ghost.range.destroy();
    ghost = null;
  }

  function cancelPlacement() {
    placing = null;
    clearGhost();
  }

  function moveGhost(pointer) {
    if (!ghost) return;
    const { col, row } = tileUnder(pointer);
    const { x, y } = tileToWorld(col, row);
    const color = onMap(pointer) && canPlaceAt(col, row) ? OK_COLOR : BAD_COLOR;
    ghost.sprite.setPosition(x, y);
    ghost.marker.setPosition(x, y).setFillStyle(color, 0.35);
    ghost.range.setPosition(x, y).setStrokeStyle(1, color, 0.8);
  }

  let selected = null;

  function select(tower) {
    selected = tower;
    selectionRing?.destroy();
    selectionRing = null;
    if (tower) {
      selectionRing = scene.add
        .circle(tower.x, tower.y, tower.stats.range)
        .setStrokeStyle(2, 0xffffff, 0.8)
        .setFillStyle(0xffffff, 0.08)
        .setDepth(900);
    }
    scene.events.emit('tower-selected', tower);
  }

  // Recompute the Talent Manager buff for every tower and show 🍷 above buffed people.
  function refreshBuffs() {
    for (const tower of state.towers) {
      tower.buffed = isBuffed(tower, state.towers);
      let icon = wineIcons.get(tower);
      if (tower.buffed && !icon) {
        icon = makeSprite(scene, 'wine-icon', tower.x, tower.y - 20, 0x8b0000, 12).setDepth(950);
        wineIcons.set(tower, icon);
      }
      icon?.setVisible(tower.buffed);
    }
  }

  function startPlacement(key) {
    if (state.over || !TOWERS[key] || !isPersonUnlocked(state.progress, key)) return; // locked: not even a ghost
    cancelPlacement();
    select(null);
    placing = key;
    const def = TOWERS[key];
    ghost = {
      marker: scene.add.rectangle(0, 0, TILE, TILE, OK_COLOR, 0.35).setDepth(1000),
      range: scene.add.circle(0, 0, towerStats(state, key).range).setStrokeStyle(1, OK_COLOR, 0.8).setDepth(1000),
      sprite: makeSprite(scene, key, 0, 0, def.color, TILE).setAlpha(0.6).setDepth(1001),
    };
    moveGhost(scene.input.activePointer);
  }

  function place(pointer) {
    const { col, row } = tileUnder(pointer);
    // Order matters: only spend money once the spot and the purchase are known to be valid.
    if (!isBuildable(scene, col, row)) return;
    if (!canBuy(placing, state.money, state.towers, state.progress).ok) return; // also refuses locked people
    const def = TOWERS[placing];
    const price = hirePrice(placing, state.progress); // after the office's hiring discount
    if (!state.trySpend(price)) return;

    const { x, y } = tileToWorld(col, row);
    const tower = {
      key: placing, def, stats: towerStats(state, placing), col, row, x, y,
      lastShot: 0, buffed: false, spent: price, // what was paid (discounted), so selling refunds 25 % of that
      sprite: makeSprite(scene, placing, x, y, def.color, TILE).setDepth(500),
    };
    state.towers.push(tower);
    cancelPlacement();
    refreshBuffs();
    scene.events.emit('tower-placed', tower);
  }

  scene.events.on('shop-select', startPlacement);

  scene.input.on('pointermove', moveGhost);

  scene.input.on('pointerdown', (pointer) => {
    if (state.over || scene.aiming) return; // while aiming an ability, the click belongs to abilityRunner
    if (pointer.rightButtonDown()) {
      cancelPlacement();
      return;
    }
    if (!onMap(pointer)) return; // the shop panel handles its own clicks
    if (placing) {
      place(pointer);
      return;
    }
    const { col, row } = tileUnder(pointer);
    select(state.towers.find((t) => t.col === col && t.row === row) ?? null);
  });

  scene.input.keyboard.on('keydown-ESC', cancelPlacement);

  // Used by selling: drop the person, its 🍷 icon, and recompute who the Talent Manager buffs.
  function removeTower(tower) {
    const i = state.towers.indexOf(tower);
    if (i === -1) return;
    state.towers.splice(i, 1);
    tower.sprite.destroy();
    wineIcons.get(tower)?.destroy();
    wineIcons.delete(tower);
    refreshBuffs();
  }

  // Perks (or vibe) changed: recompute every person's stats, who is buffed, and the open range circles.
  function refreshStats() {
    refreshTowerStats(state);
    refreshBuffs();
    if (ghost) ghost.range.setRadius(towerStats(state, placing).range);
    if (selected) {
      selectionRing?.setRadius(selected.stats.range);
    }
  }

  // Every frame: keep the ghost under the cursor while the camera scrolls (arrow keys, edge scroll).
  function update() {
    moveGhost(scene.input.activePointer);
  }

  // Checkpoint continue: people back on their tiles (restore.js), then the 🍷 icons for the buff.
  function restore(saved) {
    const placed = restoreTowers(scene, saved);
    refreshBuffs();
    return placed;
  }

  return { removeTower, select, refreshStats, update, cancel: cancelPlacement, restore };
}
