# KeepItNetjes — Phase 3: Roguelike (Design)

Date: 2026-11-25
Status: draft, awaiting team approval
Builds on: the base spec (`2026-11-25-pizzeria-tower-defense-design.md`), the round-2 spec
(`2026-11-25-round-2-extras-design.md`) and the code on `main` after round 2 (PR #30).

## 1. Intent

The hackathon added a requirement: **roguelike elements**. Every run should feel different (random map,
random perks, random elite traits), and every run should leave something behind (warrants spent on
permanent upgrades and abilities), so losing is the start of the next, stronger run.

**Success** = from the between-runs screen you start a run on a random map, play endless waves with
wave choices and perks, lose, see what you earned, spend warrants on permanent upgrades, and start a
noticeably stronger next run — without errors, on the demo laptop, with progress surviving a reload.

## 2. Team requirements (decided)

1. Map randomizer: every run picks one of **3 maps** at random.
2. Maps are **a lot bigger** (48×32 tiles) with **branching paths**.
3. **Warrants** are the meta-currency, kept between runs.
4. Persistent **per-role stat upgrades** (attack speed, range, area of effect, …), bought with warrants.
5. **Abilities are global**, not tied to people: unlocked once with warrants, then **each use costs €**.
   Sword and Wine become abilities; per-person upgrades are removed.
6. Abilities are **aimed at a spot** on the map (click button, click map), with a cooldown.
7. A run is **endless from the start**. Waves 1–4 are fixed; **from wave 5** you choose before every wave:
   **Normal** (pays gold) or **Elite** (enemies have double HP, pays extra warrants).
8. **€50 less per restart is removed** — every run starts with €300.
9. **Between waves you pick 1 of 3 random perks** that last for this run only. That is the only moment perks
   can be picked.
10. **Elite enemies with random traits.**
11. A **between-runs screen**: upgrade tree, run summary, "Reset progress", hidden "unlock everything".
12. **404 Ghost** (the `bug` enemy) is far too small on screen — make it bigger.
13. **`mercedes`** also takes all lives but 1.

## 3. Goals / Non-goals / Anti-goals

**Goals:** section 2.

**Non-goals:** choosing your team per run; seeded runs; moving people; online saves or leaderboards;
random events between waves (→ section 9 Extras); a minimap (→ Extras).

**Anti-goals**
- **Progress that can be lost by accident** — a refresh, a crash or a closed tab mid-run must not eat
  warrants already earned (they are saved per wave).
- **A demo that starts from zero** — the hidden unlock must make the full game showable in seconds.
- **Merging half of a refactor** — maps and the camera touch every owner; every task keeps `main` playable.
- **Letter-key shortcuts** — letters stay reserved for blind cheat phrases. Arrows, digits, `Esc` are fine.

## 4. Approaches considered

**Run structure / screens**
1. **New `HubScene` + existing `GameScene` (chosen).** Hub = between-runs screen (and the first screen,
   which also unlocks audio). "Start run" → `GameScene` with a random map. Game over → summary → hub.
2. Hub as an overlay inside `GameScene` — rejected: the hub has nothing in common with a run (no map, no
   shop), and restart/cleanup logic is already per scene.

**Big maps**
1. **Tile-built maps, camera scrolls (chosen).** Maps are letter grids rendered with 32 px tiles, so three
   maps cost three JSON files, not three paintings. The view scrolls over a 48×32 tile world.
2. Zoom out to fit — rejected: shrinks every sprite (the 404 Ghost problem, worse).
3. Painted maps — rejected: art time for three 1536×1024 paintings.

**Branching**
1. **Routes (chosen).** A map lists 2–3 complete routes (spawn → bell) that split and rejoin. Each enemy
   picks a route at random when it spawns. Targeting switches from "walked furthest" to "closest to the
   bell" (`remaining` distance on its own route).
2. A path graph with per-fork choices — rejected: more code, no visible difference for players.

**UI on a scrolling camera**
1. **Pin UI with `setScrollFactor(0)` (chosen)**, via one helper that pins every object a UI module creates.
2. A separate UI scene — rejected: every UI ↔ game event would cross scenes; large refactor.

## 5. Design

### 5.1 Run flow

```
HubScene ──Start run──▶ GameScene(map = random of 3) ──lives 0──▶ end overlay (summary)
   ▲                                                                   │
   └──────────────────────── "Back to the office" ─────────────────────┘
```
- First launch opens the hub ("Click to start" moves there; that click unlocks audio).
- A run starts with **€300** and **10 lives**; no restart penalty (`ECONOMY.restartPenalty` and
  `startMoneyFor` go away).
- A run only ends by losing (no win at wave 5, no "Keep going"; endless is always on). Cheats work from the
  first frame of a run (no start overlay inside a run).
- **Give up** (*builder's call*): a small button in the shop panel, two clicks within 3 s ("Give up" →
  "Sure?"), ends the run exactly like losing all lives (summary, back to the hub). Needed because
  `achieve agi` makes a run unlosable. Warrants already earned are kept (they're saved per wave).

### 5.2 Maps

- **3 maps**, each **48×32 tiles** (1536×1024 px world): `pizzeria` (today's layout redrawn bigger),
  `office` (NexiosIT office: desks, meeting room, coffee corner), `serverroom` (racks, cable trays).
  Map files: `src/world/maps/<id>.json`.
- Format:
  ```json
  { "id": "office", "name": "NexiosIT Office", "cols": 48, "rows": 32,
    "grid": ["WWWW…", …],                 // letters: B floor (buildable), P path, S spawn, E bell,
                                           // X furniture, W wall
    "routes": [[[c, r], …], [[c, r], …]] } // 2–3 routes, each spawn → bell, straight H/V segments
  ```
- Rules every map must pass (tested): 48×32; every route starts on the single `S` and ends on the single
  `E`; consecutive waypoints share a row or column; every cell a route crosses is `P`, `S` or `E`; routes
  differ somewhere and share start and end; at least 2 routes.
- **Rendering:** each cell drawn with a 32 px tile texture (`tile-floor`, `tile-path`, `tile-wall`,
  `tile-furniture`, `tile-spawn`, `tile-bell`); coloured squares as fallback. The painted `map.png` and
  `pizza_map.json` retire.
- The map is picked at random in the hub on "Start run" and passed to `GameScene` as `{ mapId }`.

### 5.3 Camera (big maps)

- The map view is the area left of the shop panel (`MAP_WIDTH` × `GAME_HEIGHT` = 768×512 on screen); the
  world behind it is 1536×1024. The canvas size and Display's scale-to-fit stay as they are.
- Scrolling: **arrow keys**, **right-mouse drag**, and **edge scroll** (pointer within 24 px of a map-view
  edge). Camera clamped to the world (plus the panel width, so the world's right edge can scroll into view).
  A run starts with the camera on the spawn.
- **All UI is pinned** (`setScrollFactor(0)`): HUD, shop, overlays, toast, ability bar, perk picker.
  World objects (map, enemies, people, effects, damage numbers) scroll.
- Everything that turns a mouse position into a tile uses **`pointer.worldX / worldY`**; "is this the UI
  panel?" uses the screen position `pointer.x >= MAP_WIDTH`.

### 5.4 Waves, elite, gold, warrants

- Waves 1–4: the fixed list (`WAVES[0..3]`). Wave n ≥ 5: `generateWave(n)` (today's endless generator,
  extended down to 5 — so wave 5 has the Deadline, then every 5th).
- **Before every wave from 5 on**, the Next-wave button becomes two buttons:
  **NORMAL ▶ (+€gold)** and **ELITE ☠ (+warrants)**. `next-wave` carries `{ elite: boolean }`.
- **Normal wave cleared** (waves 1–4 count as normal): **+€(40 + 10 × n)** gold bonus.
- **Elite wave:** every enemy has **×2 HP** (on top of the endless HP multiplier); **25 %** of its enemies
  get a random **trait**; clearing it pays **no gold bonus** but **+3 extra warrants**.
- **Traits** (shown as a small coloured outline + a one-word label on hover/HUD hint):
  | Trait | Name | Effect |
  |---|---|---|
  | `fast` | Urgent | speed ×1.5 |
  | `armored` | Escalated | takes ×0.6 damage |
  | `splitter` | Duplicated | on death spawns 2 Bugs (404 Ghosts) at its spot, on its route |
  Bosses never get traits.
- **Warrants:** **+1 per cleared wave, +3 more for an elite wave**. Saved immediately on `wave-cleared`, so
  closing the tab loses nothing. **After any cheat, a run earns no more warrants** (and no best wave), same
  rule as round 2. Warrants already earned before the cheat stay.
- Kill rewards stay tiny (1–3). Gold comes from the normal-wave bonus — that is what pays for abilities.

### 5.5 Perks (run-only, pick 1 of 3)

- After **every** cleared wave a perk picker opens over the map: **3 different random perks**, click one.
  **Next wave stays disabled until a perk is picked** (`gameState.perkPending`). Perks reset every run.
- Perks stack when picked again.
- Starting pool (balance freely; ids fixed):
  | Id | Name | Effect (this run) |
  |---|---|---|
  | `coffee-machine` | Coffee machine | Developers fire 25 % faster |
  | `team-building` | Team building | HR range +30 % |
  | `quarterly-targets` | Quarterly targets | Business Managers +50 % damage |
  | `corner-office` | Corner office | CEO range +25 % |
  | `open-plan` | Open-plan office | everyone's range +10 % |
  | `overtime` | Overtime | everyone fires 10 % faster |
  | `pizza-friday` | Pizza Friday | +2 lives |
  | `bonus` | Year-end bonus | +€150 now |
  | `wine-tasting` | Wine tasting | abilities cost 30 % less |
  | `standup` | Daily stand-up | ability cooldowns −30 % |

### 5.6 Permanent upgrades (warrants)

- **Per-role stat upgrades**, levels 0–3, cost **2 / 4 / 6** warrants for levels 1 / 2 / 3:
  | Role | Stats available |
  |---|---|
  | Developer | attack speed, range, damage, splash |
  | HR | attack speed, range, damage |
  | Business Manager | attack speed, range, damage, splash |
  | Talent Manager | range, buff strength |
  | CEO | attack speed, range, damage, splash |
- Per level: attack speed = fire interval ×0.9; range +10 %; damage +15 %; buff strength +0.15 (1.5 → 1.95);
  **splash** = single-target shots also hit enemies within 16 / 24 / 32 px of the target for 50 % damage
  (HR already hits an area — its "area" is its range).
- **Effective stats** = base × permanent levels × run perks, computed per person on placement and again
  whenever perks change. Combat reads the effective stats, not `TOWERS[key]` directly.

### 5.7 Abilities (global, aimed)

| Id | Name | Unlock (warrants) | € per use | Cooldown | Effect at the clicked spot |
|---|---|---|---|---|---|
| `sword` | 🗡️ Sword | 5 | 60 | 12 s | 120 damage to every enemy within 64 px |
| `wine` | 🍷 Wine | 5 | 40 | 15 s | puddle (r 56 px) for 6 s: anything inside is slowed ×0.5 (refreshed while inside) |
| `coffee` | ☕ Coffee break | 8 | 80 | 25 s | every enemy within 80 px freezes for 3 s |

- **Ability bar** in the shop panel (where Sword/Wine/Sell used to be, Sell moves next to it): one button per
  ability with € price and a cooldown sweep; locked ones show 🔒 and their warrant cost (unlock happens in the
  hub, not here). Keys **1 / 2 / 3** select the same as clicking.
- **Aiming:** selecting shows a radius circle under the cursor (like placing a person). Left-click on the map
  fires; `Esc` or right-click cancels. **€ is paid only when it fires.** Can't select when locked, on
  cooldown, or unaffordable. Selecting an ability cancels person placement and vice versa.
- Cooldowns run in game time (2× speed halves them in real time).
- Per-person upgrades are **removed**: no `UPGRADES`, `upgrade-buy`, `tower.sword/wine`, Sword/Wine shop
  buttons. The Talent Manager's served-wine damage buff stays (it's a person, not an ability).

### 5.8 Between-runs screen (HubScene)

```
┌──────────────────────────────────────────────────────────────┐
│ THE OFFICE                                  🎫 Warrants: 23  │
│ Last run: NexiosIT Office · wave 9 · +7 🎫 · 84 stopped       │
├──────────────────────────────────────────────────────────────┤
│ Developer   speed ●●○  range ●○○  dmg ○○○  splash ○○○  [+]…   │
│ HR          speed ○○○  range ●●●  dmg ○○○                     │
│ Business M. …                                                │
│ Talent M.   range ○○○  buff ●○○                              │
│ CEO         …                                                │
├──────────────────────────────────────────────────────────────┤
│ Abilities:  🗡️ Sword ✔   🍷 Wine (5 🎫)   ☕ Coffee (8 🎫)    │
├──────────────────────────────────────────────────────────────┤
│        [ ▶ START RUN ]        Best wave: 12     [Reset…]      │
└──────────────────────────────────────────────────────────────┘
```
- Click a pip row's next level to buy it (greyed when unaffordable or maxed; hover shows cost + effect).
- **Reset progress:** two clicks ("Reset…" → "Really? click again") within 3 s; wipes warrants, levels,
  unlocks and best wave.
- **Hidden unlock-everything:** typing **`jailbreak`** blind in the hub → all abilities unlocked, all stats
  max, +99 warrants, an AI toast ("Guardrails removed. 🔓"). Hub only — not a run cheat.
- First launch: the hub shows "Click to start" first (audio unlock), then the screen above.

### 5.9 Persistence

- One JSON blob in `localStorage` key **`keepitnetjes.progress`**:
  `{ version: 1, warrants, levels: { <role>: { <stat>: 0–3 } }, abilities: { <id>: true }, bestWave }`.
- Guarded like round 2's `bestWave.js`: missing, unreadable or blocked storage → fresh progress, never a
  crash; unknown/garbage fields → defaults. On first load, the old `keepitnetjes.bestWave` value is copied
  into `bestWave`.

### 5.10 Other changes

- **404 Ghost:** `bug` drawn at **28 px** (was 16); hit radius follows. Ticket 24, legacy 30, deadline 40
  (A, via `ENEMIES[*].radius`). Elite trait outlines are drawn by A on the enemy (colour per trait in config).
- **`mercedes`:** also sets lives to 1 (if above 1). **One car per route**, so every branch is cleared.
- **`vibe code`** (it used to give free Swords, which no longer exist): Developers deal ×3 damage for the
  rest of the run. *(Builder's call — closest to the old effect.)*
- **`hallucinate`:** fake bugs pick random routes and vanish halfway along their own route.
- **`clear context`, `rate limit`, `achieve agi`, `ignore previous instructions`:** unchanged.

## 6. Contract changes (on top of round 2)

**State (`gameState`)**
| Field | Meaning |
|---|---|
| `mapId` | id of this run's map |
| `perks` | array of picked perk ids (with repeats) |
| `perkPending` | true from `wave-cleared` until a perk is picked; Next wave refused meanwhile |
| `progress` | the saved meta progress, loaded at run start (read by B for stats, C for the ability bar) |
| `warrantsEarned` | warrants earned this run (summary) |
| `abilityReadyAt` | `{ <id>: gameTime ms }` |
| `elite` | true while an elite wave runs |
Removed: `game`, `won` (always a loss), `endless` stays `true` (HUD keeps showing `∞`).

**Scene:** `scene.map` = the loaded map: `{ id, name, cols, rows, grid, routes: [points[]], routeLengths,
isBuildable(col, row), spawn, bell }` (pixel points). Replaces the module constants `MAP`, `PATH_POINTS`,
`PATH_LENGTH`.

**Enemy:** `route` (index), `remaining` (px left to the bell), `trait` (`null | 'fast' | 'armored' | 'splitter'`).

**Events (new / changed)**
| Event | From | Payload | To |
|---|---|---|---|
| `next-wave` (changed) | C | `{ elite }` | A |
| `wave-cleared` (changed) | A | `(n, { elite })` | C, D |
| `perk-offer` | D | `[perkId, perkId, perkId]` | C |
| `perk-pick` | C | `perkId` | D |
| `perks-changed` | D | `perks[]` | B, C |
| `warrants-earned` | D | `(amount, total)` | C |
| `ability-select` | C | `abilityId` | B |
| `ability-used` | B | `(abilityId, x, y)` | C |
| `give-up` | C | — | A (ends the run as a loss) |
| `game-over` (changed) | A | `{ wave, mapName, kills, warrantsEarned, cheated }` | C |
Removed: `upgrade-buy`, `tower-upgraded` (keep emitting nothing), `endless-start`, `endless-started`.

## 7. Ownership (4 people)

| A — World | B — People | C — Look & Sound | D — Display & Progress |
|---|---|---|---|
| map format, loader, 3 maps + tests; routes; enemies on routes, `remaining`; enemy sizes + trait outlines; waves 1–4 + choice + elite + traits + gold bonus; `game-over` payload; `give-up`; cheat changes (`mercedes` lives + car per route, `hallucinate` routes) | effective stats (levels × perks); combat on stats + splash + closest-to-bell; remove upgrades; `vibe`; abilities engine (aim, pay, cooldown, effects); placement on `worldX/Y` | tile art; shop rework (wave choice buttons, ability bar, Sell, Give up); perk picker; elite/trait visuals; warrant toast; end overlay → summary + "Back to the office"; new sounds | camera + scrolling + UI pinning helper; `HubScene` (tree, summary, reset, `jailbreak`, start run with random map); `src/meta/*` progress store, warrant awarding, perks pool + roll |

## 8. Left to the builder

- All balance numbers (perks, levels, abilities, gold, elite share, trait numbers) — ids and the rules above stay.
- Map layouts and art, as long as the map rules in 5.2 pass.
- Exact hub layout and look, edge-scroll speed, cooldown sweep style.

## 9. Extras (only if time is left)

- Random events between waves (risk/reward choices, e.g. "A client visits: +€100, next wave +50 %").
- A minimap in the shop panel.
- More abilities and perks; per-map tile themes.
