# Phase 3 Plan C — Look & Sound Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Map tiles, the reworked shop panel (wave choice, ability bar, Sell, Give up), the perk picker,
ability / warrant feedback, the run summary with "Back to the office", and the new sounds.

**Architecture:** Button and text rules stay pure (`shopState.js`, `hudText.js`, `endTexts.js`, new
`perkText.js`) with Vitest tests; Phaser UI only reacts to events. Every UI object is created inside D's
`pinNew(scene, fn)` so it stays on screen while the camera scrolls.

**Tech Stack:** Phaser 3.90.0, howler 2.2.4, Vitest 3.2.4.

**Spec:** `docs/superpowers/specs/2026-11-25-phase-3-roguelike-design.md` (5.1, 5.2 tiles, 5.4, 5.5,
5.7 ability bar, 6) — also read `docs/superpowers/plans/2026-11-25-p3-00-overview.md`.

## Global Constraints

See the phase-3 overview. Your files: `src/ui/*`, `src/sound.js`, `src/soundRules.js`, `src/assets.js`,
`public/assets/**`, `tests/ui/*`, `tests/soundRules.test.js`, Section C of `src/config.js`. Static UI is
pinned by A11's wrapper in `GameScene`; **UI you create later (overlays, picker, toasts) must be built
inside `pinNew(scene, () => …)`** from `src/display/pin.js`.

## Review Focus

1. **Wave 4 → 5 transition** — the single Next-wave button becomes Normal/Elite exactly when the next wave
   is 5 or more, and both are locked during a wave and during the perk pick. → C10 test on `waveButtons`.
2. **Perk picker click-through** — clicking a perk must not place a person or fire an ability underneath. → C11 browser check.
3. **Ability bar with 0 unlocked** — three 🔒 buttons showing warrant costs, nothing clickable, no errors. → C10 test.
4. **Give up single click** — first click only arms ("Sure?"), resets after 3 s; second click emits `give-up` once. → C10 test.
5. **Summary with 0 warrants / a cheated run** — texts stay correct ("+0 🎫", "AI-assisted runs earn no warrants"). → C12 test.

---

### Task C9: Map tiles

**Files:**
- Create: `public/assets/sprites/tile-floor.png`, `tile-path.png`, `tile-wall.png`, `tile-furniture.png`, `tile-spawn.png`, `tile-bell.png` (32×32 pixel art, pizzeria/office-neutral)
- Modify: `src/assets.js` (add the six keys; remove `map`)

- [ ] **Step 1:** Make the six tiles (seamless floor and path; furniture readable as "blocked"; bell matches the old one).
- [ ] **Step 2:** Add them to `SPRITES`, drop `'map'`.
- [ ] **Step 3: Browser check:** every map renders with tiles, no seams, path clearly readable; console clean (no 404s).
- [ ] **Step 4: Commit + push** — `"art: map tiles"`.

### Task C10: Shop rework — wave choice, ability bar, Sell, Give up

**Files:**
- Modify: `src/ui/shop.js`, `src/ui/shopState.js`, `src/ui/hudText.js`, `tests/ui/shopState.test.js`

**Interfaces:**
- Consumes: `canUseAbility`, `abilityCost` (B9), `ABILITIES` (config B), `gameState.perkPending/waveActive/wave/over/progress`.
- Produces: `waveButtons(state) -> { mode: 'single'|'choice', enabled }` (choice when `wave + 1 >= 5`;
  disabled when `waveActive || perkPending || over`); `abilityButtonState(id, state, now) -> { state:
  'locked'|'cooldown'|'money'|'ready', label, cooldownLeft (0–1) }`; `createGiveUp()` arming logic
  `armGiveUp(armedAt, now) -> 'arm'|'confirm'` (confirm within 3000 ms);
  events `next-wave { elite }`, `ability-select id`, `give-up`.

- [ ] **Step 1: Write tests:** `waveButtons({wave:3,…})` → single; `{wave:4}` → choice; `perkPending true` →
  disabled; `abilityButtonState('sword', progress without sword)` → `locked`, label `'5 🎫'`; on cooldown with
  half left → `cooldown`, `cooldownLeft 0.5`; `armGiveUp(null, 0)` → arm; `armGiveUp(0, 2999)` → confirm;
  `armGiveUp(0, 3001)` → arm.
- [ ] **Step 2:** `npm test` → FAIL. **Step 3:** implement. **Step 4:** `npm test` → PASS.
- [ ] **Step 5:** Rebuild the panel: HIRE list (unchanged); **ABILITIES** row (3 buttons: icon, `€price`,
  cooldown sweep, 🔒 + warrant cost when locked; refresh every 100 ms with `scene.time.addEvent`); **Sell**
  (selected person only); **Next wave** single button or **NORMAL ▶ +€gold** / **ELITE ☠ +3 🎫**; speed
  button; small **Give up** at the bottom. Hints explain greyed buttons (locked / cooldown / budget / pick a perk first).
- [ ] **Step 6: Browser check:** choice appears from wave 5; ability buttons reflect lock/cooldown/money live;
  Give up needs two clicks.
- [ ] **Step 7: Commit + push** — `"feat(ui): shop rework for phase 3"`.

### Task C11: Perk picker and feedback

**Files:**
- Create: `src/ui/perkPicker.js`, `src/ui/perkText.js`, `tests/ui/perkText.test.js`
- Modify: `src/ui/effects.js`, `src/ui/cheatInput.js` (export the toast so others can reuse it), `src/scenes/GameScene.js` is **not** yours — create the picker from `createOverlays`

**Interfaces:**
- Consumes: `perk-offer [ids]`, `perkById` (D5), `warrants-earned (amount, total)`, `ability-used (id, x, y)`, `wave-cleared`.
- Produces: `perkCard(id) -> { title, text }`; event `perk-pick id`; `showToast(scene, text)`.

- [ ] **Step 1: Write tests:** `perkCard('coffee-machine')` → title `'Coffee machine'`, text mentions `25 %`; unknown id → throws.
- [ ] **Step 2:** `npm test` → FAIL. **Step 3:** implement. **Step 4:** `npm test` → PASS.
- [ ] **Step 5:** Picker: on `perk-offer`, a pinned modal over the map with 3 cards (title, text, icon), a
  full-screen interactive shade, cards act on `pointerup`, emit `perk-pick`, close. Feedback: `+N 🎫` toast on
  `warrants-earned`; on `ability-used`: sword slash flash ring at (x,y), coffee frost ring, sound per ability.
- [ ] **Step 6: Browser check:** picker after every wave, can't click through, closes on pick; toasts and
  ability effects show at the right world spot after scrolling.
- [ ] **Step 7: Commit + push** — `"feat(ui): perk picker and phase 3 feedback"`.

### Task C12: Run summary, HUD, sounds

**Files:**
- Modify: `src/ui/overlays.js`, `src/ui/endTexts.js`, `src/ui/hud.js`, `src/ui/hudText.js`, `src/sound.js`, `src/soundRules.js`, `tests/ui/endTexts.test.js`, `tests/ui/hudText.test.js`
- Create: `public/assets/sfx/` files for `sword wine coffee perk warrant elite`

**Interfaces:**
- Consumes: `game-over { wave, mapName, kills, warrantsEarned, cheated }`, `gameState.progress.bestWave`.
- Produces: `endTexts(payload, bestWave) -> { title, lines }`; "Back to the office" →
  `scene.scene.start('HubScene', { summary: payload })`; HUD lines `Budget`, `Lives`, `Wave n ∞`, `🎫 +N this run`.

- [ ] **Step 1: Write tests:** `endTexts({wave:9, mapName:'NexiosIT Office', kills:84, warrantsEarned:7, cheated:false}, 12)` →
  title `'The bell has fallen...'`, lines include `'Survived 8 waves'`, `'+7 🎫 warrants'`, `'Best: wave 12'`;
  `warrantsEarned 0, cheated true` → includes `"AI-assisted runs earn no warrants"`; HUD with `warrantsEarned 3`
  → line `'🎫 +3 this run'`.
- [ ] **Step 2:** `npm test` → FAIL. **Step 3:** implement; remove the start overlay, Keep going and the
  restart-money note from `overlays.js` (`scene.started = true` immediately). **Step 4:** `npm test` → PASS.
- [ ] **Step 5:** Add the six sounds (C3 pattern), wire `ability-used`, `perk-pick`, `warrants-earned`,
  `next-wave {elite:true}`.
- [ ] **Step 6: Browser check:** lose / give up → summary → Back to the office opens the hub; sounds play once each.
- [ ] **Step 7: Commit + push** — `"feat(ui): run summary and phase 3 sounds"`.
