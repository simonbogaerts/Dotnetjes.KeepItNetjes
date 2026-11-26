# Map Gimmicks (round 1): Office Darkness Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Each map gets its own gimmick. The abandoned office becomes dark: you only see monsters, and
anything can only hit them, while they stand in the light of a ceiling lamp.

**Architecture:** A light model in a pure world module (`src/world/darkness.js`) decides, in game time,
which lamps are on and whether a point is lit. Every enemy keeps an `enemy.lit` flag. Combat and
abilities only consider lit enemies. The look (fade in/out, subtle eyes in the dark, lamp glow
following the model) reacts to events only. On maps without `"dark": true`, every enemy is always lit,
so nothing changes there.

**Tech Stack:** Phaser 3.90.0, Vite 6.3.5, Vitest 3.2.4 (unchanged).

**Spec:** the product owner's brief and answers (no separate spec doc):

| Map | Gimmick |
|---|---|
| Pizza Hut | None. It is the introductory map. |
| Parking Garage | Branching routes (4 routes, already in the game). No work. |
| NexiosIT Office (abandoned) | **Darkness.** Monsters can only be seen in the light. Towers, splash and abilities can only hit lit monsters. |

Decisions:
1. **Keep the 8 lamps from the art.** About a third of the path is lit (measured: 32 % at radius 80 px, 40 % at 96 px). Two lamps barely touch the path, so they are mostly decoration. Placing people around the lit stretches *is* the puzzle.
2. **In the dark: very subtle glowing eyes.** Two tiny dots that just hint that something is moving. In the light, the monster fades in fully.
3. **Everything needs light.** Tower shots, HR area hits, splash, and Sword/Wine/Coffee abilities only affect lit monsters.
4. **A flicker hides monsters.** While a lamp flickers (about 0.2 s off), it counts as off: its monsters blink out and towers lose them.

## Global Constraints

- All phase 3 overview constraints hold (`2026-11-25-p3-00-overview.md`): own config section only, pure
  logic in Vitest, Phaser wiring checked with `npm run dev`, UI pinned (`pinNew`), no letter-key shortcuts,
  small commits, `git pull --rebase` before push.
- Branch from `main` per task: `g1-darkness-core` (A), `g1-darkness-targeting` (B), `g1-darkness-look` (C).
  B and C only depend on Task 1's **contract** (below). They can start in parallel against it and merge after Task 1.
- Lamp flicker runs on **game time** (`scene.gameTime`, so it follows 2× speed and pauses with the game), not on Phaser tweens/timers.
  It is game logic now, because it decides targeting.
- Leaks are unchanged. A monster that reaches the bell in the dark still costs a life.
- Cheats are **not** affected by light (the Mercedes car, `rate limit`, `hallucinate`). They are jokes that bypass the rules.
- Pizzeria and garage: no `"dark"` flag, so `enemy.lit` is always `true` there. Their behaviour and tests stay identical.

## Contract (Task 1 produces it; B and C consume it)

- `config.js` Section A: `DARKNESS = { radius: 88, flicker: { minMs: 2500, maxMs: 6500, offMs: 200 } }`
  (radius in world px, between the measured 80 and 96 options).
- Map JSON: `"dark": true` on `office.json`. `loadMap` passes it through as `map.dark` (default `false`).
- `scene.lighting` (created by A in `GameScene`, before enemies):
  `{ lights: [{ x, y, on }], isLit(x, y) -> boolean, update(deltaMs) }`.
  On a non-dark map, `isLit` always returns `true` and `lights` is `[]`.
- `enemy.lit: boolean`. It is set in the `Enemy` constructor and refreshed in `Enemy.update` before the move is finished,
  so it is always current when B's combat runs (GameScene order: lighting → enemies → people).
- Events (add both to `GAME_EVENTS`):
  - `'enemy-lit' (enemy, lit)`: only when the flag **changes**, and once from the constructor with the start value.
  - `'light-changed' (index, on)`: a lamp turns off (flicker start) or back on.

## Review Focus

1. **A monster that is never targetable leaks.** In the dark, towers must simply skip it, not keep a stale target. B's `pickTarget` filters every call. (Task 2 test: `unlit enemy is never picked`.)
2. **Splash and HR through the dark.** A lit main target must not splash onto an unlit neighbour, and HR's area hit skips unlit enemies. (Task 2 tests.)
3. **The flicker uses game time.** At 2× speed lamps flicker twice as often in real time, and during game over / perk pick (frozen game time) they don't flicker. (Task 1 test with a fake clock.)
4. **Non-dark maps unchanged.** All existing combat, ability and cheat tests pass without edits; `fakeScene`'s tile map has no `dark`, so `lit` is `true`. (Task 1 test: `non-dark map: always lit`.)
5. **No stuck invisible sprites.** A monster that dies or leaks while faded out leaves no eyes behind; restarting clears all fades. (Task 3 browser check.)
6. **Ability click in the dark.** Using Sword on an empty-looking dark spot spends the money but hits nothing. That is intended, so the hint text says so. (Task 3.)

---

### Task 1: Light model, `enemy.lit`, events (owner A)

**Files:**
- Create: `src/world/darkness.js`, `tests/world/darkness.test.js`
- Modify: `src/config.js` (Section A: `DARKNESS`), `src/world/maps/office.json` (`"dark": true`),
  `src/world/mapLoader.js` (`dark: def.dark ?? false`), `src/world/enemies.js` (`lit` + `enemy-lit`),
  `src/gameEvents.js` (`enemy-lit`, `light-changed`), `src/scenes/GameScene.js` (create + update lighting),
  `tests/helpers/fakeScene.js` (default `lighting` that is always lit)

**Interfaces:**
- Pure: `isLitAt(lights, x, y, radius) -> boolean` (some light with `on` within `radius`, centre distance, inclusive).
- Pure: `nextFlickerIn(rng) -> ms` in `[minMs, maxMs]`.
- `createLighting(scene, rng = Math.random)`: builds `{ lights, isLit, update }` from `scene.map` (copies `map.lights`
  x/y, every lamp `on: true`, each with its own countdown). `update(delta)` counts down in game ms. When a lamp's
  countdown hits 0 it turns off for `offMs` and emits `light-changed (i, false)`; then it turns back on, emits
  `light-changed (i, true)` and draws a new countdown.

- [ ] **Step 1: Write the failing tests** in `tests/world/darkness.test.js`

```js
import { describe, it, expect } from 'vitest';
import { isLitAt, createLighting } from '../../src/world/darkness.js';
import { DARKNESS } from '../../src/config.js';
import { fakeScene, emitsOf } from '../helpers/fakeScene.js';

const lamp = (x, y, on = true) => ({ x, y, on });

describe('isLitAt', () => {
  it('inside the radius is lit, outside is dark', () => {
    expect(isLitAt([lamp(100, 100)], 100 + 88, 100, 88)).toBe(true);
    expect(isLitAt([lamp(100, 100)], 100 + 89, 100, 88)).toBe(false);
  });
  it('a lamp that is off lights nothing', () => {
    expect(isLitAt([lamp(100, 100, false)], 100, 100, 88)).toBe(false);
  });
});

describe('createLighting', () => {
  const darkScene = () => {
    const scene = fakeScene();
    scene.map = { ...scene.map, dark: true, lights: [{ x: 100, y: 100 }] };
    return scene;
  };

  it('non-dark map: always lit, no lamps', () => {
    const l = createLighting(fakeScene());
    expect(l.lights).toEqual([]);
    expect(l.isLit(5000, 5000)).toBe(true);
  });

  it('dark map: lit near a lamp, dark elsewhere', () => {
    const l = createLighting(darkScene(), () => 0.5);
    expect(l.isLit(110, 100)).toBe(true);
    expect(l.isLit(400, 400)).toBe(false);
  });

  it('flicker turns the lamp off for offMs of game time, then on again', () => {
    const scene = darkScene();
    const l = createLighting(scene, () => 0); // first flicker after minMs
    l.update(DARKNESS.flicker.minMs);
    expect(l.isLit(100, 100)).toBe(false);
    expect(emitsOf(scene, 'light-changed').at(-1)).toEqual(['light-changed', 0, false]);
    l.update(DARKNESS.flicker.offMs);
    expect(l.isLit(100, 100)).toBe(true);
    expect(emitsOf(scene, 'light-changed').at(-1)).toEqual(['light-changed', 0, true]);
  });

  it('no game time, no flicker', () => {
    const scene = darkScene();
    const l = createLighting(scene, () => 0);
    l.update(0);
    expect(emitsOf(scene, 'light-changed')).toHaveLength(0);
  });
});
```

Plus in `tests/world/enemies.test.js`:
- `enemy on a dark map, away from lamps: lit false, emits enemy-lit false once`
- `walking into a lamp's radius flips lit to true and emits enemy-lit true once` (no duplicate per frame)
- `non-dark map: lit is always true`

- [ ] **Step 2:** `npm test` → FAIL.
- [ ] **Step 3: Implement.** `Enemy` constructor: `this.lit = scene.lighting?.isLit(start.x, start.y) ?? true`, then emit
  `enemy-lit`. In `update`, after `setPosition`, recompute and emit only on change. `GameScene.create`:
  `this.lighting = createLighting(this)` right after `loadMap`/`drawMap`. `GameScene.update`:
  `this.lighting.update(d)` before `updateEnemies`. `fakeScene`: `lighting: { lights: [], isLit: () => true, update() {} }`.
- [ ] **Step 4:** `npm test` → PASS (all existing tests unchanged).
- [ ] **Step 5: Browser check:** on the office map, log `enemy.lit` for a few enemies; it flips at the lamp edges. Pizzeria and garage are always lit.
- [ ] **Step 6: Commit + push**: `"feat(world): office darkness light model"`.

### Task 2: Only lit monsters can be hit (owner B)

**Files:**
- Modify: `src/people/combat.js`, `src/people/abilities.js`, `tests/people/combat.test.js`, `tests/people/abilities.test.js`

**Interfaces:**
- `targetsInRange`, `pickTarget`, `splashTargets` and `enemiesInRadius` only return enemies with `e.alive && e.lit !== false`.
  `lit !== false` keeps plain test objects without the field working.

- [ ] **Step 1: Write the failing tests**

```js
// combat.test.js already has: const enemy = (x, y, remaining = 100, alive = true) => ({ x, y, remaining, alive });
const dark = (x, y, remaining = 100) => ({ ...enemy(x, y, remaining), lit: false });

it('unlit enemy is never picked, even when closest to the bell', () => {
  const near = dark(10, 0, 5);
  const lit = enemy(20, 0, 50);
  expect(pickTarget(tower, [near, lit])).toBe(lit);
});
it('only unlit enemies in range: no shot', () => {
  expect(shoot(tower, [tower], [dark(10, 0)])).toEqual([]);
});
it('splash skips an unlit neighbour', () => {
  const target = enemy(10, 0);
  expect(splashTargets(target, [target, dark(14, 0)], 16)).toEqual([]);
});
it('HR area hit skips unlit enemies', () => { /* area tower, one lit + one dark in range -> only the lit one is hit */ });
// abilities.test.js
it('abilities only hit lit enemies', () => {
  const lit = { x: 1, y: 0, alive: true };
  expect(enemiesInRadius([{ x: 0, y: 0, alive: true, lit: false }, lit], 0, 0, 50)).toEqual([lit]);
});
```

Shots use `takeDamage`, so use the existing tower/enemy fixtures in `combat.test.js` for the `shoot` and HR tests.

- [ ] **Step 2:** `npm test` → FAIL. **Step 3:** add the `lit !== false` filter. **Step 4:** `npm test` → PASS.
- [ ] **Step 5: Browser check:** on the office map, a Developer next to a dark stretch doesn't fire. It fires as soon as a monster steps into the lamp light and stops when the lamp flickers.
- [ ] **Step 6: Commit + push**: `"feat(people): only lit monsters can be hit"`.

### Task 3: The look: fade, subtle eyes, lamps follow the model (owner C)

**Files:**
- Create: `src/ui/darknessLook.js`
- Modify: `src/ui/effects.js` (`mapLights`: glow follows `light-changed` instead of its own random timer;
  call `createDarknessLook(scene)`), `src/ui/shop.js` or `src/ui/tooltipText.js` (ability hint line on dark maps)

**Interfaces:**
- Consumes: `enemy-lit (enemy, lit)`, `light-changed (index, on)`, `enemy-killed`, `enemy-leaked`, `scene.map.dark`.
- Produces: nothing for others (purely visual).

Look:
- **Into the light:** the sprite tweens alpha 0 → 1 over 250 ms with a small "materialise" pop (scale 0.85 → 1, `Back.out`).
  The trait outline and health bar fade in with it.
- **Into the dark:** alpha → 0 over 300 ms while the sprite drifts 2 px down (sinks into the shadow).
  The outline and health bar go to alpha 0 with it.
- **Eyes in the dark (very subtle):** two 1 px dots, 3 px apart, colour `0xd8ffb0` at **alpha 0.18**, slightly above the
  sprite centre. A slow blink: alpha 0.18 → 0 → 0.18 for 120 ms, every 2–4 s at random per monster. They are created once per
  enemy (only on dark maps), follow it every frame (`scene.events.on('update')`, removed on shutdown), are hidden
  while lit and are destroyed on `enemy-killed` / `enemy-leaked` or when the sprite is destroyed.
- **Lamps:** each office glow sprite dims to alpha 0.15 on `light-changed (i, false)` and back to 0.8 on `(i, true)`, both over 40 ms.
  It no longer has its own random timer, so what you see always matches what towers can hit.
- **Hint:** on the office map, the ability buttons' tooltip/hint gets the line `Only hits monsters in the light`.

- [ ] **Step 1:** Implement `createDarknessLook(scene)`. It returns early when `!scene.map.dark`. Keep tween targets per enemy
  and kill the running fade before starting the opposite one (fast in/out at a lamp edge must not leave alpha half-way).
- [ ] **Step 2:** Switch `mapLights` to `light-changed`.
- [ ] **Step 3: Browser check (office):**
  - Monsters appear only around lamps, with the pop on entry and the sink on exit.
  - In the dark, only the faint eyes are visible, and only if you look for them.
  - A lamp flicker blinks its monsters out.
  - Kills and leaks in the dark leave no eyes behind.
  - At 2× speed it still looks right.
  - Restart is clean.
  - Pizzeria and garage look unchanged.
- [ ] **Step 4: Commit + push**: `"feat(ui): office darkness look"`.

---

## Later (not in this plan)

- A gimmick for the pizzeria once players know the basics, e.g. a pizza oven that briefly speeds up monsters walking past.
- Showing lit path stretches while placing a person on the office map, e.g. a faint outline of each lamp radius.
