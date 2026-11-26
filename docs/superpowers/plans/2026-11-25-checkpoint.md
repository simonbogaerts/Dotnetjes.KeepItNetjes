# Checkpoints Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Buy a checkpoint between waves (€100); when the run ends, continue from it (used up) or start
a new run — also after a reload.

**Architecture:** A pure checkpoint store (`src/meta/checkpoint.js`, guarded `localStorage` like D5) saves a
JSON snapshot of the run. "Continue" restarts `GameScene` with `{ checkpoint }`; after all modules exist,
`GameScene` calls each owner's restore function in the spec's order. Everything else reuses the existing
restart cleanup.

**Tech Stack:** Phaser 3.90.0, Vite 6.3.5, Vitest 3.2.4.

**Spec:** `docs/superpowers/specs/2026-11-25-checkpoint-design.md` — also the phase-3 overview
`docs/superpowers/plans/2026-11-25-p3-00-overview.md` for the contract and listener order.

## Global Constraints

- Phase-3 overview constraints hold: own files and own `config.js` section, pure logic in Vitest with
  `tests/helpers/fakeScene.js`, Phaser wiring checked with `npm run dev`, UI built inside `pinNew`, no
  letter-key shortcuts, every new event in `GAME_EVENTS`, one branch + PR per task.
- `CHECKPOINT = { price: 100, storageKey: 'keepitnetjes.checkpoint' }` (config Section D).
- Checkpoint only when `!waveActive && !perkPending && !over && money >= CHECKPOINT.price`; the `commit` cheat
  skips only the price (and, like every cheat, sets `cheated`).
- A continue **deletes** the checkpoint before the run is rebuilt; "New run" and the hub's Reset… delete it too.
- Warrants only for `wave-cleared n` with `n > paidUpTo` (and not cheated).
- Restored perks are assigned directly (never via `perk-pick`); restored people cost nothing and play no
  place sound/effect.

## Review Focus

1. **Reload mid-run after a checkpoint** — the hub shows "↺ Continue run (wave N)" and continuing restores the
   run. → Task 6 browser check + Task 1 round-trip test.
2. **Continue clicked twice / continue, die, continue again without a new checkpoint** — the second continue
   finds nothing; no duplicate run. → Task 3 test `continue deletes the checkpoint`.
3. **Warrant farm** — checkpoint at 12, die at 15, continue: waves 13–15 pay nothing, 16 pays. → Task 2 test.
4. **Odd states in the snapshot** (money −€500 after `mercedes`, `immortal`, `vibe`, 0 perks) — restored as
   saved, no crash. → Task 3 test `restores cheat flags and negative money`.
5. **A saved person on a tile that is not buildable on the map / unknown tower key / garbage JSON** — dropped,
   or no checkpoint at all; never a crash. → Task 1 load tests.

---

### Task 1: Checkpoint store (D)

**Files:**
- Create: `src/meta/checkpoint.js`, `tests/meta/checkpoint.test.js`
- Modify: `src/config.js` (Section D: `CHECKPOINT`)

**Interfaces:**
- Produces:
  - `snapshotRun(gameState, now) -> snapshot` — `{ version: 1, mapId, wave, money, lives, kills, warrantsEarned,
    paidUpTo, perks, cheated, immortal, vibe, towers: [{ key, col, row, spent }], cooldownsLeft: { id: ms } }`
    (`cooldownsLeft[id] = max(0, abilityReadyAt[id] − now)`, only ids > 0; `paidUpTo` from `gameState.paidUpTo ?? 0`).
  - `saveCheckpoint(storage, snapshot)`, `clearCheckpoint(storage)` — never throw.
  - `loadCheckpoint(storage, map = null) -> snapshot | null` — null for missing / throwing storage / bad JSON /
    non-object / `version !== 1`; drops towers with an unknown `key` and, when `map` is given, towers on cells
    where `!map.isBuildableCell(col, row)` and duplicate cells; clamps `wave ≥ 0`, `lives ≥ 1`, `kills ≥ 0`,
    `warrantsEarned ≥ 0`, `paidUpTo ≥ 0`; keeps negative `money`; unknown perk ids dropped; booleans coerced.
  - `markPaid(storage, wave, amount)` — if a checkpoint is saved: `paidUpTo = max(paidUpTo, wave)`,
    `warrantsEarned += amount`, save.

- [ ] **Step 1: Write tests** (memory storage `{ getItem, setItem, removeItem }` + `fakeScene().map`):
  - round trip: `saveCheckpoint` then `loadCheckpoint` → equal.
  - `snapshotRun` on a state with 2 towers, perks `['bonus']`, `abilityReadyAt { sword: 5000 }`, `now 2000` →
    `towers` `[{key,col,row,spent}]` ×2, `cooldownsLeft { sword: 3000 }`, `vibe` false.
  - null for: nothing saved, `'{oops'`, `'42'`, `{ version: 2 }`, throwing storage.
  - a tower with key `'wizard'` and a tower on a path cell are dropped; duplicates dropped.
  - `lives: 0` → 1; `money: -500` kept.
  - `clearCheckpoint` → load null; `markPaid(s, 14, 1)` on a saved `{ paidUpTo: 12, warrantsEarned: 5 }` →
    `paidUpTo 14`, `warrantsEarned 6`; `markPaid` with nothing saved → still nothing saved.
- [ ] **Step 2:** `npm test` → FAIL. **Step 3:** implement. **Step 4:** `npm test` → PASS.
- [ ] **Step 5: Commit + PR** — `"feat(meta): checkpoint store"`.

### Task 2: Buying a checkpoint, warrants after continuing (D)

**Files:**
- Modify: `src/meta/run.js`, `src/gameEvents.js` (add `checkpoint-set`, `checkpoint-saved`, `checkpoint-refused`), `tests/meta/run.test.js`, `tests/gameEvents.test.js`

**Interfaces:**
- Consumes: Task 1; `checkpoint-set` (C, Task 5); `cheat-activated 'commit'` (C's cheat list, Task 5).
- Produces: `gameState.paidUpTo` (starts 0); `createRunProgress(scene)` returns `{ restore(snapshot) }` —
  sets `gameState.perks = [...snapshot.perks]` (no `perk-pick`), `gameState.paidUpTo = snapshot.paidUpTo`,
  emits `perks-changed`; events `checkpoint-saved (wave)`, `checkpoint-refused (reason)` with reason
  `'wave'|'perk'|'over'|'money'` (from C's `checkpointButton` rules — same order: over, wave, perk, money).

- [ ] **Step 1: Write tests:**
  - `checkpoint-set` between waves with €300 → money 200, saved snapshot `{ wave, money: 200 }`, one
    `checkpoint-saved [wave]`; again → money 100, still one saved (replaced).
  - refused (nothing paid, nothing saved, one `checkpoint-refused` with the reason) when `waveActive`,
    `perkPending`, `over`, or money 99.
  - `cheat-activated 'commit'` between waves with €40 → money stays 40, checkpoint saved, `checkpoint-saved`;
    during a wave → nothing saved, `checkpoint-refused ['wave']`; another cheat id → nothing saved.
  - warrants: `paidUpTo 12`, `wave-cleared 13` → no `warrants-earned`, progress unchanged, `paidUpTo` stays 12;
    `wave-cleared 16` (paidUpTo 15) → +1, `paidUpTo 16`; with a saved checkpoint, a paid wave updates its
    `paidUpTo` and `warrantsEarned` (`markPaid`).
  - `restore({ perks: ['pizza-friday','bonus'], paidUpTo: 7 })` → perks set, lives and money **unchanged**, one
    `perks-changed`, `paidUpTo 7`.
  - `GAME_EVENTS` contains both new events.
- [ ] **Step 2:** `npm test` → FAIL. **Step 3:** implement. **Step 4:** `npm test` → PASS.
- [ ] **Step 5: Commit + PR** — `"feat(meta): buy a checkpoint; no warrants twice"`.

### Task 3: Continue a run — state, waves, wiring, game over (A)

**Files:**
- Modify: `src/state.js`, `src/world/waveRunner.js`, `src/world/waves.js`, `src/scenes/GameScene.js`, `tests/state.test.js`, `tests/world/waveRunner.test.js`
- Create: `src/world/restore.js`, `tests/world/restore.test.js`

**Interfaces:**
- Consumes: Task 1 (`loadCheckpoint`, `clearCheckpoint`), Task 2 (`runProgress.restore`), Task 4 (`people.restore`).
- Produces:
  - `restoreState(gameState, snapshot)` (state.js) — sets `wave, money, lives, kills, warrantsEarned, cheated,
    immortal, vibe`; no events.
  - `runner.skipTo(n)` — the next `start()`/`startWith()` plays wave `n + 1`; `waves.skipTo(n)` forwards it.
  - `restoreCheckpoint(scene, snapshot)` (restore.js) — order: `restoreState` → `waves.skipTo(wave)` →
    `runProgress.restore` → `people.restore(snapshot)` → emit `money-changed`, `lives-changed`, `wave-changed`.
  - `GameScene.create`: if `data.checkpoint`, `clearCheckpoint(storage)` **first**, then after all modules
    `restoreCheckpoint(this, data.checkpoint)`; keep `this.runProgress = createRunProgress(this)`.
  - `game-over` payload gains `checkpoint: { wave } | null` (from `loadCheckpoint(browserStorage())`).

- [ ] **Step 1: Write tests:**
  - waveRunner: `skipTo(4)` then `start()` → returns false for the fixed list and `startWith(generateWave(5))`
    plays wave 5 (`current() 5`); `skipTo(2)` then `start()` → plays `WAVES[2]` (`current() 3`).
  - waves (fakeScene): after `skipTo(12)`, `next-wave { elite: true }` → wave 13, elite.
  - state: `restoreState` with `{ money: -500, immortal: true, vibe: true, cheated: true, lives: 1, wave: 9 }` →
    all set exactly.
  - restore.js (fakeScene with stub `waves`, `runProgress`, `people` recording calls): calls in the spec order,
    then the three change events with the restored values.
  - game over with a saved checkpoint at wave 12 → payload `checkpoint { wave: 12 }`; without → `null`.
  - `continue deletes the checkpoint`: a GameScene-level helper `takeCheckpoint(storage)` (in restore.js:
    load + clear, returns the snapshot) → second call returns null.
- [ ] **Step 2:** `npm test` → FAIL. **Step 3:** implement. **Step 4:** `npm test` → PASS.
- [ ] **Step 5: Commit + PR** — `"feat(world): continue a run from a checkpoint"`.

### Task 4: Re-place people and restore cooldowns (B)

**Files:**
- Modify: `src/people/placement.js`, `src/people/towers.js`, `src/soundRules.js` (C's, one line), `src/ui/effects.js` (C's, one line), `tests/people/placement-restore.test.js` (create), `tests/soundRules.test.js`

**Interfaces:**
- Consumes: Task 1's snapshot shape.
- Produces: `createPeople(scene)` returns `{ update, restore({ towers, cooldownsLeft }) }`. `restore` places each
  tower without `trySpend` (stats from `towerStats`, `spent` from the snapshot, `lastShot 0`), skips
  `!isBuildable` cells, recomputes the Talent Manager buff once, emits `tower-placed (tower, { restored: true })`
  per tower, and sets `abilityReadyAt[id] = scene.gameTime + cooldownsLeft[id]`.
  C side: `sfxForEvent('tower-placed', tower, { restored: true })` → `null`; the place puff is skipped too.

- [ ] **Step 1: Write tests:** restore 3 towers (dev, tm next to dev, ceo) on fakeScene → `gameState.towers` length
  3, money unchanged, dev `buffed true`, `spent` as saved, CEO `canBuy` → `'limit'`; a tower on a path cell is
  skipped; cooldowns `{ sword: 3000 }` at `gameTime 500` → `abilityReadyAt.sword 3500`; soundRules restored → null.
- [ ] **Step 2:** `npm test` → FAIL. **Step 3:** implement. **Step 4:** `npm test` → PASS.
- [ ] **Step 5: Commit + PR** — `"feat(people): restore people and cooldowns from a checkpoint"`.

### Task 5: Checkpoint button, toast, end-of-run choices (C)

**Files:**
- Modify: `src/ui/shopState.js`, `src/ui/shop.js`, `src/ui/overlays.js`, `src/ui/endTexts.js` (if a line is added), `tests/ui/shopState.test.js`

**Interfaces:**
- Consumes: `CHECKPOINT`, `checkpoint-saved`, `game-over.checkpoint`, `loadCheckpoint`/`clearCheckpoint`.
- Produces: cheat `{ id: 'commit', phrase: 'commit', reply: "git commit -m 'checkpoint' ✔ — your run is saved. 💾" }`
  in `src/ui/cheats.js`; toast on `checkpoint-refused` (`wave` → "Commit rejected: wave still running ⛔",
  `perk` → "Pick a perk first", `over` → nothing, `money` → "Not enough budget for a checkpoint");
  `checkpointButton(state) -> { enabled, reason: null|'wave'|'perk'|'over'|'money' }`; shop button
  `📍 €100` emitting `checkpoint-set`; toast `📍 Checkpoint saved at wave N` on `checkpoint-saved`; end overlay:
  **↺ Continue from wave N** (when `payload.checkpoint`) → `scene.scene.restart({ checkpoint: loadCheckpoint(storage, scene.map) })`,
  **🏢 Back to the office** (unchanged), **↻ New run** → `clearCheckpoint` then restart without data.

- [ ] **Step 1: Write tests:** `checkpointButton` enabled with €100 between waves; reasons `wave`, `perk`,
  `over`, `money` (€99). Cheats: `pushKey` typing `commit` → `cheatId 'commit'`; `replyFor('commit')` contains
  `git commit`.
- [ ] **Step 2:** `npm test` → FAIL. **Step 3:** implement. **Step 4:** `npm test` → PASS.
- [ ] **Step 5: Browser check:** type `commit` between waves → free checkpoint, both toasts, HUD 🤖 tag; type it
  during a wave → "Commit rejected" toast, nothing saved. Buy at wave 3 (money −100, toast); lose at wave 6 → Continue → wave 4 next, same
  people/perks/money as at the checkpoint; Continue is gone after continuing; New run → fresh €300, no Continue.
- [ ] **Step 6: Commit + PR** — `"feat(ui): checkpoint button and continue"`.

### Task 6: Hub — continue a saved run (D)

**Files:**
- Modify: `src/scenes/HubScene.js`, `src/meta/hubText.js`, `tests/meta/hubText.test.js`

**Interfaces:**
- Consumes: `loadCheckpoint`, `clearCheckpoint`.
- Produces: `continueLabel(snapshot) -> '↺ Continue run (wave N)'`; with a checkpoint the hub shows that button
  (starts `GameScene` with `{ checkpoint }`) and **▶ START NEW RUN** (clears it, hint "drops your checkpoint");
  Reset… also clears it.

- [ ] **Step 1: Write tests:** `continueLabel({ wave: 12 })` → `'↺ Continue run (wave 12)'`.
- [ ] **Step 2:** `npm test` → FAIL. **Step 3:** implement. **Step 4:** `npm test` → PASS.
- [ ] **Step 5: Browser check (Review Focus 1):** buy a checkpoint, reload the page → hub shows Continue run
  (wave N) → restores the run; START NEW RUN drops it; Reset… drops it.
- [ ] **Step 6: Commit + PR** — `"feat(meta): continue a saved run from the hub"`.
