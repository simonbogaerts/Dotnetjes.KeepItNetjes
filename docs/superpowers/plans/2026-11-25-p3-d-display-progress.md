# Phase 3 Plan D — Display & Progress Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** A scrolling camera over the big maps with pinned UI, the saved meta progress (warrants, levels,
abilities, best wave), perk offers during a run, and the between-runs HubScene.

**Architecture:** `src/meta/progress.js` and `src/meta/perks.js` are pure (injectable storage / rng,
Vitest). `src/meta/run.js` wires them into a run via events. `src/display/camera.js` and `pin.js` handle
the camera; `src/scenes/HubScene.js` is the between-runs screen.

**Tech Stack:** Phaser 3.90.0, Vitest 3.2.4.

**Spec:** `docs/superpowers/specs/2026-11-25-phase-3-roguelike-design.md` (5.1, 5.3, 5.4 warrants, 5.5,
5.6 costs, 5.8, 5.9, 6) — also read `docs/superpowers/plans/2026-11-25-p3-00-overview.md`.

## Global Constraints

See the phase-3 overview. Your files: `src/display/*`, `src/meta/*`, `src/scenes/HubScene.js`,
`src/main.js`, `index.html`, `tests/meta/*`, `tests/display/*`, Section D of `src/config.js` (create it).
A11 creates your stubs — pull it first; until then work on D5 (pure).

## Review Focus

1. **Garbage, old-version or blocked `localStorage`** — fresh progress, never a crash; the old
   `keepitnetjes.bestWave` is migrated once. → D5 tests.
2. **Buying a level with exactly enough warrants / at max level / double-click** — one level, correct cost,
   saved; no negative warrants. → D5 tests + D7 check.
3. **Warrants after a cheat, or the same wave cleared event twice** — none after `cheated`; each
   `wave-cleared` counts once. → D6 tests.
4. **Edge scroll while the pointer is over the shop panel** — no scrolling from the panel side; the world's
   right edge is still reachable. → D4 test on `scrollDelta`.
5. **`jailbreak` typed in a run** — does nothing there (hub only). → D7 check.

---

### Task D4: Camera and UI pinning

**Files:**
- Modify: `src/display/camera.js`, `src/display/pin.js` (A11 stubs)
- Create: `tests/display/camera.test.js`

**Interfaces:**
- Produces: `pinNew(scene, fn) -> fn's result` (every display object added to `scene.children` during `fn`,
  including container children, gets `setScrollFactor(0)`); `scrollDelta({ pointerX, pointerY, keys, viewW, viewH, edge = 24, speed }, deltaMs) -> { dx, dy }`
  (pure: arrows and edges within the map view `0..MAP_WIDTH` only); `createCamera(scene)`: bounds
  `(0, 0, map.width + SHOP_WIDTH, map.height)`, starts centred on `scene.map.spawn`, arrow keys + right-drag + edge scroll.

- [ ] **Step 1: Write tests:** pointer at x 10 → `dx < 0`; x 760 (map view 768) → `dx > 0`; x 800 (panel) → `dx 0`;
  y 5 → `dy < 0`; left arrow held → `dx < 0`; centre → `{0,0}`; `pinNew` on a fake scene that adds two objects
  and a container with one child → all three pinned, objects added before untouched.
- [ ] **Step 2:** `npm test` → FAIL. **Step 3:** implement. **Step 4:** `npm test` → PASS.
- [ ] **Step 5: Browser check** (big map from A12, or a temporary larger camera bound): arrows, right-drag
  and edge scroll move the world, never past the edges; HUD, shop, toasts and overlays stay put; screen shake
  still works; scale-to-fit and fullscreen still fine.
- [ ] **Step 6: Commit + push** — `"feat(display): scrolling camera and pinned UI"`.

### Task D5: Progress store and perks pool (push within ~20 min)

**Files:**
- Create: `src/meta/progress.js`, `src/meta/perks.js`, `tests/meta/progress.test.js`, `tests/meta/perks.test.js`
- Modify: `src/config.js` (Section D: `META = { storageKey: 'keepitnetjes.progress', levelCosts: [2, 4, 6], maxLevel: 3, warrantsPerWave: 1, roleStats: { dev: ['speed','range','damage','splash'], hr: ['speed','range','damage'], bm: ['speed','range','damage','splash'], tm: ['range','buff'], ceo: ['speed','range','damage','splash'] } }`, `PERKS` per spec 5.5 with `mods` — see interfaces)

**Interfaces:**
- Produces: `freshProgress()`; `loadProgress(storage) -> progress`; `saveProgress(storage, progress)`;
  `levelCost(currentLevel) -> number | null` (null at max); `buyLevel(progress, role, stat) -> { ok, reason: null|'max'|'warrants'|'stat', progress }`
  (`stat` must be in `META.roleStats[role]`); `unlockAbility(progress, id) -> { ok, reason: null|'owned'|'warrants', progress }`
  (cost `ABILITIES[id].unlock`); `addWarrants(progress, n)`; `unlockEverything(progress)` (all abilities, all
  stats max, +99); `PERKS` entries `{ id, name, text, mods: [{ role, stat, mult }], lives?, money?, abilityCostMult?, abilityCooldownMult? }`;
  `perkById(id)`; `rollPerks(rng, n = 3) -> id[]` (distinct).
- Progress shape: `{ version: 1, warrants: 0, levels: {}, abilities: {}, bestWave: 0 }`.

- [ ] **Step 1: Write tests:** fresh load from empty storage → `freshProgress()`; storage holding `'{oops'`, a
  non-object, or `version: 99` → fresh; throwing storage → fresh, `saveProgress` doesn't throw; old key
  `keepitnetjes.bestWave = '7'` with no progress → `bestWave 7`; `levelCost(0) 2`, `(2) 6`, `(3) null`;
  `buyLevel` with 2 warrants on `dev.range` 0 → level 1, warrants 0; again → `'warrants'`; at 3 → `'max'`;
  `('tm','splash')` → `'stat'`; `unlockAbility('coffee')` with 7 → `'warrants'`, with 8 → ok, again → `'owned'`;
  `rollPerks(seq rng, 3)` → 3 distinct valid ids; every `PERKS` id from spec 5.5 present.
- [ ] **Step 2:** `npm test` → FAIL. **Step 3:** implement (immutable: return new progress objects). **Step 4:** `npm test` → PASS.
- [ ] **Step 5: Commit + push** — `"feat(meta): progress store and perks pool"`. Tell B and C.

### Task D6: Run progress wiring

**Files:**
- Modify: `src/meta/run.js` (A11 stub)
- Create: `tests/meta/run.test.js`

**Interfaces:**
- Consumes: `wave-cleared (n, { elite })` (A13), `perk-pick id` (C11), `gameState.cheated`.
- Produces: at create: `gameState.progress = loadProgress(browserStorage())`, `gameState.perks = []`;
  on `wave-cleared`: unless `cheated` → `addWarrants(1 + (elite ? ELITE.warrantsBonus : 0))`, `bestWave = max`,
  save, `gameState.warrantsEarned += amount`, emit `warrants-earned (amount, total)`; then (always, unless over)
  `perkPending = true`, emit `perk-offer rollPerks(rng)`. On `perk-pick` (only if pending and the id was
  offered): push to `gameState.perks`, apply `lives` / `money`, `perkPending = false`, emit `perks-changed`.

- [ ] **Step 1: Write tests** (fakeScene + `createState` + memory storage): normal clear → +1 saved, one
  `warrants-earned [1, 1]`, one `perk-offer` with 3 ids, `perkPending true`; elite clear → +4; `cheated` →
  no warrants, no save, still a perk offer; `perk-pick` of an offered id → `perks` has it, `perkPending false`,
  one `perks-changed`; picking a non-offered id or picking twice → ignored; `pizza-friday` → lives +2;
  `bonus` → money +150; bestWave saved as the max.
- [ ] **Step 2:** `npm test` → FAIL. **Step 3:** implement. **Step 4:** `npm test` → PASS.
- [ ] **Step 5: Browser check:** clear a wave → toast + picker (once C11 lands; until then check
  `gameState` in the console); reload mid-run → warrants kept.
- [ ] **Step 6: Commit + push** — `"feat(meta): warrants and perks during a run"`.

### Task D7: HubScene

**Files:**
- Modify: `src/scenes/HubScene.js` (A11 stub), `src/main.js` if needed
- Create: `src/meta/hubText.js`, `tests/meta/hubText.test.js`

**Interfaces:**
- Consumes: `progress.js`, `effectiveStats` (B7) for hover text, `ABILITIES`, `META.roleStats`, `pickMapId`,
  `MAPS` (A), scene data `{ summary }` from C12, C's `pushKey`-style matching (write a small local matcher for
  `jailbreak`, letters only).
- Produces: `summaryLine(summary) -> string` (e.g. `'Last run: NexiosIT Office · wave 9 · +7 🎫 · 84 stopped'`, `''` without summary);
  `statRowText(role, stat, level) -> string`.

- [ ] **Step 1: Write tests:** `summaryLine` with/without a summary; `statRowText('dev','range',2)` → contains
  `'●●○'` and the next cost `6`; at 3 → `'MAX'`.
- [ ] **Step 2:** `npm test` → FAIL. **Step 3:** implement. **Step 4:** `npm test` → PASS.
- [ ] **Step 5:** Build the hub (spec 5.8 sketch, 960×512): first launch "Click to start" (audio unlock),
  warrants top right, summary line, one row per role with clickable pips (buy next level → save → redraw,
  hover shows cost and the effect from `effectiveStats`), abilities row with unlock buttons, **▶ START RUN**
  (`scene.start('GameScene', { mapId: pickMapId() })`), best wave, **Reset…** (two clicks within 3 s →
  `saveProgress(freshProgress())`), blind `jailbreak` → `unlockEverything` + save + toast "Guardrails removed. 🔓".
- [ ] **Step 6: Browser check:** buy levels and unlocks, reload → kept; Reset clears; `jailbreak` works in the
  hub only; Start run → random map; summary shows after a run.
- [ ] **Step 7: Commit + push** — `"feat(meta): between-runs hub"`. Then join A16.
