// Owner: B — runs the global aimed abilities (phase 3, spec 5.7). Rules live in abilities.js.
// createAbilityRunner: firing, effects and wine puddles (tested on fakeScene).
// setupAbilityInput: aim mode, mouse, Esc and the 1 / 2 / 3 keys (Phaser wiring, checked in the browser).
import { ABILITIES, MAP_WIDTH, MAP_HEIGHT } from '../config.js';
import { makeSprite } from '../assets.js';
import { abilityCost, abilityCooldownMs, canUseAbility, enemiesInRadius } from './abilities.js';

// A puddle re-applies its slow this long, every frame an enemy is inside: leaving it ends the slow soon after.
const PUDDLE_REFRESH_MS = 250;
const PUDDLE_DEPTH = 300; // on the floor: under people (500) and enemies
const AIM_DEPTH = 1000; // like the placement ghost
const OK_COLOR = 0x33cc33;
const BAD_COLOR = 0xff3333;

const EFFECTS = {
  sword: (scene, x, y) => {
    const { radius, damage } = ABILITIES.sword;
    enemiesInRadius(scene.gameState.enemies, x, y, radius).forEach((e) => e.takeDamage(damage));
  },
  coffee: (scene, x, y) => {
    const { radius, freezeMs } = ABILITIES.coffee;
    enemiesInRadius(scene.gameState.enemies, x, y, radius).forEach((e) => e.applySlow(0, freezeMs));
  },
  // wine is a puddle that lasts: see createAbilityRunner.
};

export function createAbilityRunner(scene) {
  const puddles = []; // { x, y, until, sprite }

  function slowInPuddles() {
    const { radius, slowFactor } = ABILITIES.wine;
    for (const p of puddles) {
      for (const e of enemiesInRadius(scene.gameState.enemies, p.x, p.y, radius)) {
        // Never weaken or stretch a stronger slow (a Coffee freeze, a `rate limit`).
        if (e.slowFactor < slowFactor) continue;
        e.applySlow(slowFactor, PUDDLE_REFRESH_MS);
      }
    }
  }

  function dropPuddle(x, y) {
    const { radius, puddleMs } = ABILITIES.wine;
    const sprite = makeSprite(scene, 'fx-puddle', x, y, 0x8b0000, radius * 2).setAlpha(0.6).setDepth(PUDDLE_DEPTH);
    puddles.push({ x, y, until: scene.gameTime + puddleMs, sprite });
    slowInPuddles();
  }

  // Fires at world point (x, y): check → pay → effect → cooldown → 'ability-used'. True when it fired.
  function fire(id, x, y) {
    const state = scene.gameState;
    const now = scene.gameTime;
    if (state.over || !ABILITIES[id] || !canUseAbility(id, state, now).ok) return false;
    const perks = state.perks ?? [];
    if (!state.trySpend(abilityCost(id, perks))) return false;

    if (id === 'wine') dropPuddle(x, y);
    else EFFECTS[id](scene, x, y);

    state.abilityReadyAt[id] = now + abilityCooldownMs(id, perks);
    scene.events.emit('ability-used', id, x, y);
    return true;
  }

  // Every frame (game time): expire puddles, slow whoever is inside the rest.
  function update() {
    const now = scene.gameTime;
    for (let i = puddles.length - 1; i >= 0; i--) {
      if (scene.gameState.over || now >= puddles[i].until) {
        puddles[i].sprite.destroy();
        puddles.splice(i, 1);
      }
    }
    slowInPuddles();
  }

  return { fire, update, puddleCount: () => puddles.length };
}

const KEYS = { ONE: 'sword', TWO: 'wine', THREE: 'coffee' };

// Aim mode. `placement` is setupPlacement's return value: choosing an ability cancels person placement,
// and choosing a person (shop-select) cancels aiming. While aiming, placement ignores map clicks (scene.aiming).
export function setupAbilityInput(scene, runner, placement) {
  let aiming = null; // ability id
  let circle = null;
  scene.aiming = false;

  const worldPoint = (pointer) => scene.cameras.main.getWorldPoint(pointer.x, pointer.y);
  const onMap = (p) => p.x < MAP_WIDTH && p.y < MAP_HEIGHT;

  function cancel() {
    aiming = null;
    scene.aiming = false;
    circle?.destroy();
    circle = null;
  }

  function moveCircle() {
    if (!circle) return;
    const pointer = scene.input.activePointer;
    const { x, y } = worldPoint(pointer);
    const color = onMap(pointer) ? OK_COLOR : BAD_COLOR;
    circle.setPosition(x, y).setStrokeStyle(2, color, 0.9).setFillStyle(color, 0.15);
  }

  function select(id) {
    const state = scene.gameState;
    if (state.over || !ABILITIES[id]) return;
    if (aiming === id) { cancel(); return; } // choosing the same ability again puts it away
    if (!canUseAbility(id, state, scene.gameTime).ok) return; // locked, cooling down or unaffordable
    cancel();
    placement.cancel();
    placement.select(null);
    aiming = id;
    scene.aiming = true;
    circle = scene.add.circle(0, 0, ABILITIES[id].radius).setDepth(AIM_DEPTH);
    moveCircle();
  }

  scene.events.on('ability-select', select);
  scene.events.on('shop-select', cancel);
  scene.events.on('game-over', cancel);

  // Registered after placement's own pointerdown, which skips the click while scene.aiming is true.
  scene.input.on('pointerdown', (pointer) => {
    if (!aiming) return;
    if (pointer.rightButtonDown()) { cancel(); return; }
    if (!onMap(pointer)) return; // the shop panel handles its own clicks; keep aiming
    const { x, y } = worldPoint(pointer);
    runner.fire(aiming, x, y);
    cancel();
  });

  scene.input.keyboard.on('keydown-ESC', cancel);
  for (const [key, id] of Object.entries(KEYS)) {
    scene.input.keyboard.on(`keydown-${key}`, () => scene.events.emit('ability-select', id));
  }

  return { cancel, update: moveCircle, isAiming: () => aiming !== null };
}
