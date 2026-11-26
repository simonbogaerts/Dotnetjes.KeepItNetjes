# KeepItNetjes — Pizzeria Tower Defense (Design)

Date: 2026-11-25
Status: draft, awaiting team approval

## 1. Intent

A hackathon entry for NexiosIT: a small, **working** tower defense game that runs in a browser page.
Setting: a pizzeria, named **Pizza Hut** in-game (team decision). IT trouble walks along a path between the tables toward the **bell**; the player
places NexiosIT people along the path to stop it. Pixel art style, company humour throughout.

**Success** = at the end of the hackathon, the game opens in a browser and can be played from first
wave to a win or a loss without errors.

## 2. Constraints

- **Time budget: 4 hours total for 3 people combined** → ~80 minutes each, working in parallel.
- Tech stack (decided by the team): **Phaser** (npm) and **howler.js** for sound effects.
- Pixel art style.
- Three people must work at the same time without blocking each other or causing merge conflicts.
- **Every team member builds with Claude Code with the superpowers skills.** The full
  scope in this document is therefore in reach; the implementation plan should be detailed
  step-by-step tasks per person that an AI coding agent can execute and verify.
- Demo: **run locally** with `npm run dev` on one laptop. No hosting/deploy step. *(Builder's call —
  change if a shareable link is needed.)*

## 3. Goals / Non-goals / Anti-goals

**Goals**
- One complete, playable level with win and lose conditions.
- Five NexiosIT roles as towers, two upgrades, a Talent Manager wine buff.
- The easter egg economy (see 5.4).
- Sound effects for the key moments.

**Non-goals** (do not build)
- Multiple maps or levels, save games, menus beyond a start/end message, settings, mobile/touch
  support, selling towers, tower rotation animations, a backend.

**Anti-goals** (would make it a failure even if it "works")
- Nothing runs at demo time because pieces were never merged → integrate early and often.
- Art or sound blocking game logic → coloured placeholders until sprites land.
- Copying real Pizza Hut logos or artwork → the name is used, but all art is drawn/sourced by the team.

## 4. Approaches considered

1. **Split by area with a shared contract** — World / People / Look & Sound, each in their own files,
   with one `config.js` holding all numbers. *Chosen:* the only split where all three write useful
   code in parallel. Trade-off: People depends on World having a walking enemy early (~minute 25).
2. Split by content (each person builds some towers + enemies end to end) — rejected: everyone edits
   the same game loop, many conflicts, nothing works until the core exists.
3. One coder, two asset makers — rejected: 80 minutes is too little for one person to code it all.

## 5. Game design

### 5.1 Map
- Top-down pizzeria floor, tile grid of **32×32 px**, canvas **960×640**: map 30×18 tiles (960×576) plus a 64 px UI bar at the bottom for HUD + shop.
- A fixed path, defined as a list of waypoints in `config.js`, winding between tables and ending at
  the **bell** (bottom-right or right edge).
- Towers can be placed on any free grid cell that is **not path, not a table, not already occupied**.
- Tables are drawn on the map and block placement (they are scenery).

### 5.2 Enemies (IT trouble)
| Key | Name | HP | Speed (px/s) | Kill reward |
|---|---|---|---|---|
| `bug` | Bug | 30 | 90 | 1 |
| `ticket` | Support Ticket ("URGENT!!!") | 70 | 60 | 2 |
| `legacy` | Legacy System (beige 2003 server on legs) | 250 | 35 | 3 |
| `deadline` | Deadline (boss, wave 5, optional) | 1200 | 25 | 0 |

An enemy reaching the bell removes **1 life** (the Deadline removes all remaining lives).
Lives: **10**.

### 5.3 Towers (NexiosIT people)
| Key | Name | Price | Limit | Range | Damage | Fire every | Behaviour |
|---|---|---|---|---|---|---|---|
| `dev` | Software Developer | 100 | — | 110 | 8 | 0.3 s | single target, throws code |
| `hr` | HR | 150 | — | 75 | 6 | 0.8 s | hits **all** enemies in range |
| `bm` | Business Manager (sales) | 200 | — | 190 | 40 | 1.5 s | single target, long range |
| `tm` | Talent Manager | 300 | **1** | 110 | — | — | does not attack; serves wine, see below |
| `ceo` | CEO | 500 | **1** | 150 | 30 | 0.5 s | single target, strong all-rounder |

- Targeting: the enemy **furthest along the path** within range.
- Shots may be instant hits with a short visual (line/projectile tween) — no physics.
- **Talent Manager wine buff:** every other tower within the Talent Manager's range does
  **+50 % damage**. Shown by a 🍷 icon above each boosted person. Buff is recalculated when towers
  are placed (positions never change).
- The shop greys out CEO and Talent Manager once one is placed.

### 5.4 Economy (easter egg)
- Start money: €300 in the first game, €50 less after every restart, never below the cheapest person (€100) — team decision during round 1 (`startMoneyFor` in `state.js`). Kill rewards are tiny (1–3, table above).
- So the player effectively plans their whole defence up front. This is intentional — do not
  "fix" it during balancing.

### 5.5 Upgrades (bought for a placed person)
Click a placed person to select them; the shop then offers:
- 🗡️ **Sword** — price 150 — that person's damage **×3** ("clears everything that walks past").
- 🍷 **Wine (thrown)** — price 100 — that person's hits make enemies **tipsy**: speed ×0.5 for 2 s,
  purple tint.
- Each person can have each upgrade **once** (both allowed). Not available on the Talent Manager.
- Note: two kinds of wine exist on purpose (team decision): the Talent Manager *serves* wine to
  colleagues (stronger), upgraded people *throw* wine at enemies (slower). Keep the visuals distinct.

### 5.6 Waves
Five waves, started by a **"Next wave"** button (no auto timer). Spawn interval ~0.8 s.

| Wave | Content |
|---|---|
| 1 | 10 bug |
| 2 | 8 bug, 6 ticket |
| 3 | 12 ticket, 2 legacy |
| 4 | 10 bug, 10 ticket, 5 legacy |
| 5 | 8 ticket, 6 legacy, 1 deadline (boss, last) |

**Win:** all five waves cleared with lives > 0. **Lose:** lives reach 0.
All numbers in this document are starting values for balancing, not fixed requirements.

### 5.7 Sound (howler.js)
Effects only, no music required: `place`, `shoot`, `hit`, `enemyDie`, `bellHit` (life lost),
`upgrade`, `win`, `lose`. Sources: a free 8-bit SFX pack or generated with jsfxr.
All sound goes through `src/sound.js` (`playSfx(name)`); no other file imports Howler.

### 5.8 Screens / UI
- Single Phaser scene for the game. A start overlay ("Click to start" — also needed to unlock audio
  in browsers) and an end overlay ("You win" / "The bell has fallen") with a restart button.
- HUD bar: money, lives, wave n/5, "Next wave" button.
- Shop panel: five person buttons (price, greyed if unaffordable or limit reached) and, when a person
  is selected, Sword / Wine buttons.

## 6. Technical design

**Stack:** Vite dev server, **Phaser 3 (latest 3.x)**, howler.js, plain JavaScript (no TypeScript —
speed). Phaser game config `pixelArt: true`. Shapes (`Graphics` rectangles/circles) are placeholders
for every sprite until art exists.

### 6.1 File ownership
| Owner | Files |
|---|---|
| **A — World** | `index.html`, `src/main.js`, `src/scenes/GameScene.js`, `src/state.js`, `src/world/map.js`, `src/world/enemies.js`, `src/world/waves.js` |
| **B — People** | `src/people/towers.js`, `src/people/placement.js`, `src/people/upgrades.js` |
| **C — Look & Sound** | `src/ui/hud.js`, `src/ui/shop.js`, `src/ui/overlays.js`, `src/sound.js`, `src/assets.js`, `public/assets/**` |
| **Shared** | `src/config.js` — one section per owner, each edits only their section |

### 6.2 Contracts between parts
`src/config.js` exports `MAP` (tile size, waypoints, table cells, bell position), `ENEMIES`,
`WAVES`, `TOWERS`, `UPGRADES`, `ECONOMY` (start money, lives) — values from section 5.

`src/state.js` (A) — the single source of game state:
```js
state = { money, lives, wave, towers: [], enemies: [] }
trySpend(amount) -> boolean   // deducts + emits 'money-changed'
earn(amount)
loseLife(n)
```

Enemy object (A) — anything with: `x, y, alive, progress` (distance along path),
`takeDamage(amount)`, `applySlow(factor, ms)`.

`GameScene` (A) wires everything in `create()`:
```js
preloadAssets(this)        // C, in preload()
createHud(this)            // C
createShop(this)           // C
createPeople(this)         // B — returns { update(time, delta) }
```
and calls `people.update()` and enemy updates from `update()`.

**Events** (emitted on `scene.events`):
| Event | Emitted by | Payload | Used by |
|---|---|---|---|
| `money-changed`, `lives-changed`, `wave-changed` | A (state) | new value | C (HUD, shop greying) |
| `enemy-killed` | A | enemy | C (sound) |
| `enemy-leaked` | A | enemy | C (sound) |
| `next-wave` | C (button) | — | A |
| `shop-select` | C | tower key | B (enter placement mode) |
| `tower-placed` | B | tower | C (sound, shop limits) |
| `tower-selected` | B | tower or null | C (show upgrade buttons) |
| `upgrade-buy` | C | `'sword' \| 'wine'` | B (applies to selected tower, uses `trySpend`) |
| `tower-shot` | B | tower, target | C (sound) |
| `game-over` | A | `{ won: boolean }` | C (overlay, sound) |

### 6.3 Timeline (minutes from start, all in parallel)
| Time | A — World | B — People | C — Look & Sound |
|---|---|---|---|
| 0–10 | Vite + Phaser skeleton, `config.js`, `state.js`, push | Read contracts, start `towers.js` against them | Pick/draw sprites, find SFX, start `sound.js` |
| 10–25 | Map drawing + one enemy walking the path, push | Placement on grid with placeholder squares | HUD + shop with placeholder buttons |
| 25–50 | Waves, lives, bell, win/lose, push | Targeting, shooting, damage; TM buff; limits | Overlays, wire sounds to events, swap in sprites |
| 50–65 | **Integration: everyone merges to main and plays it** | Upgrades (Sword, Wine) | Polish art |
| 65–80 | Balance numbers in `config.js`, bug fixes, demo run-through | ← | ← |

Merge rule: small commits, pull before push, push at least every ~15 minutes. Only `config.js` is
shared, and each person touches only their section.

## 7. Left to the builder

- Exact sprite sizes, colours, and art sources (free packs allowed).
- Exact balance numbers (section 5 is a starting point; keep the easter egg).
- How shots are visualised.
- Exact map layout, as long as the path winds between tables to the bell.

## 8. Open items

- ~~Can anything be prepared before the clock starts?~~ **Resolved: yes.** The skeleton (Vite +
  Phaser + howler, `config.js` with all section 5 values, `state.js`, and stub modules for every
  owner exposing the contract in 6.2) is prepared in advance. The 0–10 minute row of 6.3 is done
  before the event; everyone starts on real work at minute 0. B tests against a debug enemy
  spawned by the stub until A's real enemies land.
- Who creates the remote repository and the `main` branch (the local repo has no commits yet and
  is on `master`).
