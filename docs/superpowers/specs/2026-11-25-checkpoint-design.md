# KeepItNetjes — Checkpoints (Design)

Date: 2026-11-25
Status: draft, awaiting approval
Builds on: the phase-3 spec (`2026-11-25-phase-3-roguelike-design.md`), the in-between fixes
(`docs/superpowers/plans/2026-11-25-fixes-01-in-between.md`) and the code on `main` (PR #53).

## 1. Intent

The client doesn't want to **lose a long run** to one bad wave. During a run the player can buy a
**checkpoint** between waves. When the run ends, they choose: **continue from the checkpoint** (back at
that moment, same people on the same tiles, same perks, same ability cooldowns) or **start a new run**.

**Success** = a player who set a checkpoint at wave 12 and loses at wave 15 clicks "Continue from wave 12"
and is playing wave 13 seconds later with exactly the defence they had — also after closing the tab.

## 2. Decisions (from the client / user)

1. A checkpoint is set **by the player**, with a button, **between waves only**.
2. It **costs money**: **€100** per checkpoint (config value, easy to tune).
3. It is **used up when you continue** from it. To be safe again, buy a new one.
4. One checkpoint per run: buying a new one replaces the old one.
5. It is **saved in the browser**, so it survives a reload or a closed tab.
6. The blind-typed cheat **`commit`** sets a checkpoint **for free** (ignores the cost).

## 3. Goals / Non-goals / Anti-goals

**Goals:** buy a checkpoint between waves; on game over choose Continue / Back to the office / New run;
continue restores the run exactly; the hub offers "Continue run" when a checkpoint is saved.

**Non-goals:** checkpoints during a wave; several save slots; saving enemies or a wave in progress;
continuing a run on a different map; online saves.

**Anti-goals**
- **A warrant farm.** Waves already cleared (and paid) before dying must not pay warrants again after continuing.
- **A broken save that crashes the game.** Missing, blocked or garbage storage → no checkpoint, never an error.
- **A stale checkpoint.** "New run" (end overlay or hub) deletes it; continuing deletes it; a checkpoint
  never leaks into another run.
- **Breaking `main` while half of it is merged.** Every task keeps the game playable.

## 4. Approaches considered

1. **Snapshot + restart (chosen).** On "Checkpoint", the run state is saved as a small JSON blob in
   `localStorage` (guarded like D's progress store). On "Continue", `GameScene` restarts and rebuilds the
   state from the blob. The restart already wipes listeners, timers and effects, so the only new work is
   "re-place people" and "restore state"; surviving a reload comes for free.
2. Rewind in place (roll back inside the running scene) — rejected: every module would need its own reset;
   leftover effects/listeners are exactly the bugs round 1 had to fix.
3. Record and replay every action — rejected: complex, slow for long runs, and needs fully reproducible
   randomness.

## 5. Design

### 5.1 Flow

```
run, between waves ──[📍 Checkpoint €100]──▶ snapshot saved (money already −€100)
        │
     game over ──▶ summary: [↺ Continue from wave N] [🏢 Back to the office] [↻ New run]
                         │                      │                         └─ deletes the checkpoint
                         │                      └─ hub shows [↺ Continue run (wave N)] next to START RUN
                         └─ checkpoint deleted (used up), GameScene restarts and restores wave N
```
- "Continue from wave N" appears only when a checkpoint is saved. N = the wave **cleared** when it was set;
  the next wave to play is N + 1.
- In the hub, **START RUN** with a checkpoint saved deletes it (label "▶ START NEW RUN" and a hint saying the
  checkpoint will be dropped). Upgrades bought in the hub before continuing **do** apply (people's stats come
  from the progress store), which is what "buffed towers" means.

### 5.2 When the button works

`📍 Checkpoint €100` in the shop is enabled only when **all** hold: not during a wave (`!waveActive`), no perk
pick open (`!perkPending`), run not over, `money ≥ CHECKPOINT.price`. Hints explain why it is greyed out.
Setting a checkpoint again replaces the saved one (and costs again). A toast confirms
("📍 Checkpoint saved at wave N").

### 5.2b The `commit` cheat

- Typed blind like the other AI cheats (phrase `commit`, id `commit`), it sets a checkpoint **without paying**.
- Same moments as the button: between waves, no perk pick open, run not over. Otherwise nothing is saved and
  an AI toast says why (`checkpoint-refused`, e.g. "Commit rejected: wave still running ⛔").
- AI reply on success (cheat toast): **"git commit -m 'checkpoint' ✔ — your run is saved. 💾"**, followed by
  the normal "📍 Checkpoint saved at wave N" toast.
- *(Author's call, overridable)* Like every cheat it sets `gameState.cheated`: the run is AI-assisted from then
  on and earns no more warrants — otherwise `commit` would be a free way around the €100 price.

### 5.3 What is saved

Storage key **`keepitnetjes.checkpoint`**, one JSON object:

| Field | Meaning |
|---|---|
| `version` | `1` |
| `mapId` | the run's map |
| `wave` | last cleared wave (0 = before wave 1) |
| `money`, `lives` | after paying for the checkpoint |
| `kills`, `warrantsEarned` | this run's totals so far (the summary keeps counting) |
| `paidUpTo` | highest wave whose warrants were already paid this run (see 5.5) |
| `perks` | picked perk ids, with repeats |
| `cheated`, `immortal`, `vibe` | cheat flags carry over (`vibe` = Developers ×4 for the rest of the run) |
| `towers` | `[{ key, col, row, spent }]` |
| `cooldownsLeft` | `{ <abilityId>: ms of game time still to wait }` (0 or missing = ready) |

Not saved: enemies (there are none between waves), game speed (a continued run starts at 1×), the
perk offer (the button is disabled while one is open), selection/aiming, camera.

Load rules (like D5): missing / unreadable / blocked / wrong version / garbage → **no checkpoint**. Unknown
tower keys, tiles that are not buildable on the map, or duplicate tiles are dropped; numbers are clamped
(money may be negative after `mercedes`, lives ≥ 1, wave ≥ 0).

### 5.4 Continuing

`GameScene` is started with `{ checkpoint: <snapshot> }` (both from the end overlay and from the hub). The
snapshot is **deleted from storage before** the run is rebuilt (used up). In `create()`, after all modules
exist, the run is restored in this order:
1. **State (A):** `wave`, `money`, `lives`, `kills`, `warrantsEarned`, `cheated`, `immortal`, `vibe`; emit
   `money-changed`, `lives-changed`, `wave-changed` so HUD and shop show it.
2. **Waves (A):** the wave runner continues at `wave + 1` (fixed waves 1–4 or generated from 5, as normal).
3. **Perks (D):** `gameState.perks = snapshot.perks` assigned **directly** — never through `perk-pick`, which would
   pay Pizza Friday / Year-end bonus again (the saved money and lives already include them); emit
   `perks-changed` (B recomputes stats).
4. **People (B):** each saved person is placed on its tile without paying, with `spent` restored (so Sell
   refunds correctly), stats from current levels × perks, Talent Manager buff recomputed. Restored people do
   not play the place sound/effect (`tower-placed` is emitted with a `restored: true` flag, or not at all —
   builder's call, as long as shop limits (CEO / Talent Manager sold out) update).
5. **Abilities (B):** `abilityReadyAt[id] = gameTime + cooldownsLeft[id]`.
6. **Warrants (D):** the run's `paidUpTo` is restored.

### 5.5 Warrants after continuing (no farm)

D's run progress keeps `paidUpTo` = the highest wave whose warrants were paid **this run**. On
`wave-cleared n`: warrants only if `n > paidUpTo` (and not cheated); then `paidUpTo = n`. While a checkpoint
is saved, every paid wave also updates `paidUpTo` **and `warrantsEarned` inside the saved checkpoint** (so the
summary of a continued run counts every warrant of the run), so after dying at wave 15
and continuing from wave 12, waves 13–15 pay nothing and wave 16 pays again. Best wave works as today (max).

### 5.6 Game over

`game-over` payload gains `checkpoint: { wave } | null` (A reads the saved checkpoint, D's store). The end
overlay (C) shows **↺ Continue from wave N** first when it is not null, then **🏢 Back to the office** and
**↻ New run** (the current "Restart" — now deletes the checkpoint).

### 5.6b Other places that touch the checkpoint

- **Reset… in the hub** also deletes the checkpoint (it wipes all progress).
- **Build order:** independent of the in-between fixes plan (perk cadence etc.); either can land first —
  perks are offered by wave number and the snapshot never holds an open perk offer.

### 5.7 Contract

| Item | Owner | Shape |
|---|---|---|
| `src/meta/checkpoint.js` | D | `loadCheckpoint(storage, map?) -> snapshot | null`, `saveCheckpoint(storage, snapshot)`, `clearCheckpoint(storage)`, `snapshotRun(gameState, now) -> snapshot`, `markPaid(storage, wave)` |
| Config `CHECKPOINT = { price: 100, storageKey: 'keepitnetjes.checkpoint' }` | D (Section D) | |
| Event `checkpoint-set` | C (shop button) → D | — (the `commit` cheat is `cheat-activated 'commit'`, handled by D as a free set) |
| Event `checkpoint-refused` | D → C (toast) | reason `'wave' | 'perk' | 'over' | 'money'` |
| Event `checkpoint-saved` | D → C (toast, shop refresh) | `wave` |
| `game-over` payload `checkpoint` | A | `{ wave } \| null` |
| `GameScene` data `{ checkpoint }` | A (wiring), C and D (start it) | the snapshot |
| `restoreTowers(scene, towers)` | B (`placement.js`) | places without paying; returns placed towers |
| Wave runner `skipTo(n)` | A | the next `start()` / `startWith()` plays wave `n + 1` |
| `paidUpTo` | D (`run.js`) | number, in run progress and in the saved checkpoint |

New events go into `GAME_EVENTS` (restart cleanup + coverage test).

### 5.8 Ownership

| A — World | B — People | C — Look & Sound | D — Display & Progress |
|---|---|---|---|
| restore state, `skipTo`, `GameScene` restore order, `game-over.checkpoint`, events | `restoreTowers`, cooldown restore | shop button + hints, toast, end-overlay buttons | `checkpoint.js` store, `checkpoint-set` handling (pay, snapshot, save), `paidUpTo`, hub Continue / START NEW RUN |

## 6. Calls made after the builder check (author's calls, not the client's)

- `vibe` is saved and restored with the other cheat flags.
- Perks are restored by direct assignment, so perk bonuses (lives, money) are never paid twice.
- `markPaid` also adds the paid warrants to the saved `warrantsEarned` (correct run summary after continuing).
- The hub's Reset… deletes the checkpoint too.

## 7. Left to the builder

- Button look and exact place in the shop; toast wording; hub layout of the Continue button.
- Whether restored people emit `tower-placed` (with a `restored` flag) or a separate event, as long as shop
  limits and the Talent Manager buff are right and no "place" sound plays for each restored person.
- The price stays in config; balance freely.
