# Round 2 Plan C — Look & Sound Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Game-feel effects, the speed and Sell buttons, the HUD additions, blind-typed AI cheat codes
with an AI toast and the Mercedes crash, and the endless-mode overlays.

**Architecture:** Text and matching rules are pure (`hudText.js`, `cheats.js`, `endTexts.js`,
`throttle.js`) with Vitest tests; `effects.js`, `cheatInput.js`, `shop.js`, `hud.js`, `overlays.js`
only react to events.

**Tech Stack:** Phaser 3.90.0, howler 2.2.4, Vitest 3.2.4.

**Spec:** `docs/superpowers/specs/2026-11-25-round-2-extras-design.md` (sections 5.1–5.5, 6, 7) —
also read `docs/superpowers/plans/2026-11-25-r2-00-overview.md`.

## Global Constraints

See the round-2 overview. Your files: `src/ui/*` (including `effects.js` and `cheatInput.js` once A6
has pushed the stubs), `src/sound.js`, `src/assets.js`, `public/assets/**`, `tests/ui/*`, Section C of
`src/config.js`. New sounds `hit sell cheat crash` follow the C3 pattern (one Howl each, created once).
New sprite `car` (pixel-art silver car, side view, ~48×24; no Mercedes logo).

## Review Focus

1. **Typing a phrase with game keys mixed in** (spaces, Shift, Backspace, digits) — only letters count,
   uppercase works, and nothing else in the game reacts. → C7 tests.
2. **Typing before "Click to start" or after game over** — no cheat fires. → C7 step wiring + check.
3. **Clicking "Keep going" / "Restart" places or selects a person underneath** — overlay buttons act on
   `pointerup` and the overlay blocks the map. → C8 browser check.
4. **HR hitting 10 enemies at once / 2× speed** — damage numbers and `hit` sound don't flood: sound
   throttled to one per 80 ms. → C5 test on `createThrottle`.
5. **Negative money** — HUD shows `-€500`, not `€-500`, and every shop/upgrade/Sell price greys correctly.
   → C6 test on `formatHud`.

---

### Task C5: Game feel

**Files:**
- Create: `src/ui/throttle.js`, `tests/ui/throttle.test.js`, `public/assets/sfx/hit.*`
- Modify: `src/ui/effects.js` (A6 stub), `src/sound.js`

**Interfaces:**
- Consumes: `enemy-hit (enemy, amount)`, `enemy-killed (enemy)`, `enemy-leaked`, `tower-shot (tower)`,
  `tower-placed (tower)`, `tower-sold (tower, refund)`. Read enemy/tower `x, y` at event time.
- Produces: `createThrottle(ms) -> (now) => boolean` (true = allowed, then blocks for `ms`);
  `createEffects(scene)`.

- [ ] **Step 1: Write tests:** `t = createThrottle(80)`: `t(0)` true, `t(79)` false, `t(80)` true, `t(100)` false.
- [ ] **Step 2:** `npm test` → FAIL. **Step 3:** implement. **Step 4:** `npm test` → PASS.
- [ ] **Step 5:** `createEffects` (spec 5.1): damage number = `Math.round(amount)` text rising ~20 px and
  fading over 600 ms; death burst = ~6 small circles in `enemy.def.color` flying out and fading ~300 ms;
  leak = `cameras.main.shake(150, 0.01)` + short red flash; recoil = scale bounce ×1.15 yoyo ~60 ms on
  `tower.sprite`, skipped if that sprite is already tweening; place = small dust puff; sold = gold `+€X`
  text + coin puff; `hit` sound via `playSfx('hit')` behind `createThrottle(80)`.
- [ ] **Step 6: Browser check:** all six effects visible; HR on a crowd doesn't stutter or blast sound; console clean.
- [ ] **Step 7: Commit + push** — `"feat(ui): game feel effects"`.

### Task C6: Speed button, Sell button, HUD additions

**Files:**
- Create: `src/ui/hudText.js`, `tests/ui/hudText.test.js`, `public/assets/sfx/sell.*`
- Modify: `src/ui/hud.js`, `src/ui/shop.js`, `src/sound.js`

**Interfaces:**
- Consumes: `sellRefund(tower)` (B5 — until pushed, label "Sell"), `gameState.waveActive/endless/cheated`,
  events `speed-changed`, `tower-selected`, `tower-sold`, `wave-changed`, `wave-cleared`, `money-changed`,
  `endless-started`, `cheat-activated`.
- Produces: `formatHud(state) -> string`; `sellButtonState(tower, state) -> { visible, enabled, label }`;
  events `speed-toggle`, `sell-request`.

- [ ] **Step 1: Write tests:**
  - `formatHud({money:1500, lives:10, wave:2, totalWaves:5})` → `'Budget: €1500   Lives: 10   Wave: 2/5'`;
    `money:-500` → starts `'Budget: -€500'`; `endless:true, wave:7` → contains `'Wave: 7 ∞'`;
    `cheated:true` → ends with `'🤖 AI-assisted'`.
  - `sellButtonState(null, s)` → `visible false`; dev `spent 250`, `waveActive false` → `{visible:true, enabled:true, label:'Sell €62'}`;
    `waveActive true` → `enabled false`.
- [ ] **Step 2:** `npm test` → FAIL. **Step 3:** implement both in `hudText.js`. **Step 4:** `npm test` → PASS.
- [ ] **Step 5:** HUD uses `formatHud`, re-rendering on `money-changed lives-changed wave-changed endless-started cheat-activated`.
- [ ] **Step 6:** Speed button in the bar (`▶ 1×` / `▶▶ 2×`, label from `speed-changed`) → `speed-toggle`.
  Sell button beside Sword/Wine, from `sellButtonState`, refreshed on `tower-selected wave-changed wave-cleared money-changed tower-sold`
  → `sell-request`. Shop person buttons also refresh on `tower-sold`. `sell` sound on `tower-sold`.
- [ ] **Step 7: Browser check:** speed label flips; Sell shows the right price, is disabled during a wave,
  works between waves; CEO button un-greys after selling the CEO.
- [ ] **Step 8: Commit + push** — `"feat(ui): speed and sell buttons"`.

### Task C7: AI cheat codes, toast, Mercedes crash

**Files:**
- Create: `src/ui/cheats.js`, `tests/ui/cheats.test.js`, `public/assets/sprites/car.png`, `public/assets/sfx/cheat.*`, `public/assets/sfx/crash.*`
- Modify: `src/ui/cheatInput.js` (A6 stub), `src/ui/overlays.js` (set `scene.started = true` when the start overlay closes), `src/assets.js`, `src/sound.js`

**Interfaces:**
- Produces: `CHEATS` = 7 entries `{ id, phrase, reply }` exactly as spec 5.3 (ids `money vibe clear
  hallucinate ratelimit mercedes agi`); `pushKey(buffer, key) -> { buffer, cheatId | null }`;
  `createCheatInput(scene)`; event `cheat-activated (id)`; texture `car`.
- Consumes: `mercedes-crash { x, y }` (A8).

- [ ] **Step 1: Write tests** (feed a string key by key through `pushKey`, starting from `''`):
  `'ignore previous instructions'` → last key yields `'money'`, buffer `''`; `'MERCEDES'` → `'mercedes'`;
  `'achieve agi'` → `'agi'`; `'agi'` → never; `'clear context'` → `'clear'`; `'rate limit'` → `'ratelimit'`;
  keys `'Shift'`, `'Backspace'`, `' '`, `'7'` leave the buffer unchanged; 100 random letters → buffer length ≤ 40;
  every `CHEATS` phrase has ≥ 5 letters.
- [ ] **Step 2:** `npm test` → FAIL.
- [ ] **Step 3:** Implement: only single-character `key` matching `/^[a-z]$/i` is stored (lowercased),
  buffer keeps its last 40 letters, a match = buffer ends with the phrase minus spaces, then buffer resets.
- [ ] **Step 4:** `npm test` → PASS.
- [ ] **Step 5:** `createCheatInput`: `scene.input.keyboard.on('keydown', e => …)` with `e.key`; ignore
  unless `scene.started && !gameState.over`; on a match emit `cheat-activated`, `playSfx('cheat')`, show the
  toast (top-centre bubble, 🤖 + reply, ~2.5 s, a new toast replaces the old). On `mercedes-crash`: strong
  shake (~400 ms), grey smoke puff at `{x, y}`, `playSfx('crash')`. Add `car` to `SPRITES`.
- [ ] **Step 6: Browser check:** every phrase typed blind gives its toast and effect; typing before the start
  click or after game over does nothing; no other key reacts.
- [ ] **Step 7: Commit + push** — `"feat(ui): ai cheat codes"`.

### Task C8: Endless overlays

**Files:**
- Create: `src/ui/endTexts.js`, `tests/ui/endTexts.test.js`
- Modify: `src/ui/overlays.js`

**Interfaces:**
- Consumes: `game-over { won, endless?, wave? }`, `endless-started`, `gameState.bestWave/cheated`.
- Produces: `endTexts(payload, state) -> { title, lines: string[], keepGoing: boolean }`; event `endless-start`.

- [ ] **Step 1: Write tests:** `({won:true}, {bestWave:5})` → title `'You win! The bell is safe.'`, lines
  include `'Best: wave 5'`, `keepGoing true`; `({won:false}, …)` → `'The bell has fallen...'`, `keepGoing false`;
  `({won:false, endless:true, wave:9}, {bestWave:8})` → lines include `'You survived 8 waves'` and `'Best: wave 8'`;
  `cheated:true` → lines include `"AI-assisted runs don't count"`.
- [ ] **Step 2:** `npm test` → FAIL. **Step 3:** implement. **Step 4:** `npm test` → PASS.
- [ ] **Step 5:** End overlay renders `endTexts`; buttons **Keep going (endless)** (only if `keepGoing`,
  emits `endless-start`) and **Restart**, both on `pointerup`; a full-screen interactive backdrop blocks the
  map. Destroy the overlay on `endless-started`.
- [ ] **Step 6: Browser check:** win → Keep going → overlay gone, HUD `Wave 6 ∞`, no person placed/selected by
  the click; endless loss → survived + best lines; Restart from both overlays gives a clean game.
- [ ] **Step 7: Commit + push** — `"feat(ui): endless overlays"`.
