# KeepItNetjes — Unlocks, Support, Manual (Design)

Date: 2026-11-25
Status: draft, awaiting approval
Builds on: the phase 3 spec (`2026-11-25-phase-3-roguelike-design.md`) and `main` after PR #55
(in-between fixes, incl. shop person tooltips).

## 1. Intent

Five changes from the product owner:

1. **Splash only for HR.** No other person has area damage or can level it.
2. **People are unlocked with warrants.** Only Developers are free. The Talent Manager needs every other
   person except the CEO unlocked; the CEO needs all others unlocked.
3. **Support people**, in a section of their own in the shop. The first one is a **Light**. Its effect is
   decided later: for now it is an empty support person (placeable, does nothing).
4. **A warrant upgrade that lowers the hiring cost** of people in a run.
5. **A user manual in the office** explaining the controls and the cheats.
6. **A bestiary in the office**: which enemies you have defeated, and how many.

Why (as far as stated): unlocks give warrants a long-term goal and make early runs simpler; splash on
every role blurred the roles (HR is *the* area person); the manual makes controls and cheats discoverable.

**Success** = a fresh save can only hire Developers; spending warrants in the office unlocks HR and BM,
then TM, then CEO, and a discount makes hiring cheaper; nobody but HR hits more than one enemy; a Light
can be placed and sold from the SUPPORT section; the office's **?** opens a manual listing every control and cheat.

## 2. Goals / Non-goals / Anti-goals

**Goals:** section 1.

**Non-goals:** what the Light actually does (later round); more support people; a manual inside a run;
hiding cheats behind spoilers; per-person discounts.

**Anti-goals**
- **Old saves breaking or losing value.** A save from before this change loads without errors, and warrants
  already spent on splash levels are given back.
- **A locked person that can still be hired** (shop button, placement, or any other path).
- **The Light shooting, buffing, or being buffed in a way that changes combat.** It must be inert.
- **Letter-key shortcuts.** The manual opens by click only; `Esc` may close it.

## 3. Decisions

### 3.1 Splash only for HR
- Remove `splash` from `META.roleStats` for `dev`, `bm`, `ceo`. HR's area is its range (already
  levellable); HR does not get a new stat.
- `effectiveStats` no longer produces splash for anyone (`splash: 0`); `combat.js` splash code and
  `STATS.splash` are removed, as is the splash hint text in `hubText.js` and the splash part of the shop tooltip.
- **Refund on load:** when a saved progress contains splash levels, the warrants spent on them
  (`levelCosts` summed per level: 1 → 2, 2 → 6, 3 → 12) are added back and the levels dropped. The refund
  is counted inside `clean()` before unknown stats are dropped; the next save writes the cleaned progress,
  so it can never be paid twice (builder's call: no forced save on load needed).

### 3.2 Unlocking people
| Person | Unlock (warrants) | Requires unlocked |
|---|---|---|
| Developer | free (always unlocked) | — |
| HR | 3 | — |
| Business Manager | 4 | — |
| Talent Manager | 6 | dev, hr, bm |
| CEO | 10 | dev, hr, bm, tm |

- Costs and requirements live in config (owner D), e.g. `META.unlocks = { hr: { cost: 3, needs: [] }, … }`.
- Progress gets `people: { hr: true, … }` (Developer implied). Old saves load with only Developers unlocked
  (no grandfathering).
- `unlockPerson(progress, key)` → `{ ok, reason: null | 'owned' | 'needs' | 'warrants', progress }`.
- **Office:** a "People" row (5 entries) above the stat rows: unlocked ✔ / cost 🎫 / "needs …". Stat-level
  rows of a locked person are dimmed and refuse purchase (`reason: 'locked'`, hint "Unlock <name> first").
- **Shop:** a locked person's button shows 🔒 and the unlock cost, is disabled, hint "Unlock in the office".
  `canBuy` gets the unlock check so placement can't bypass it (reason `'locked'`, checked first).
- `jailbreak` (`unlockEverything`) also unlocks every person and maxes the Hiring discount (my call).
- Old saves keep stat levels already bought for HR / BM / TM / CEO; they are inactive (row dimmed) until
  that person is unlocked, then apply as before (my call — nothing bought is lost).

### 3.3 Hiring discount
- New office upgrade **Hiring discount**, 3 levels, warrant costs **2 / 4 / 6** (same as stat levels),
  **−10 % per level** on every person's price (support included), stored as `progress.discount` (0–3).
- Price in a run = `Math.round(price × (1 − 0.1 × level))`, one helper `hirePrice(key, progress)` used by
  shop labels, tooltips, `canBuy` and placement. `tower.spent` stores the discounted price, so selling
  refunds 25 % of what was actually paid.

### 3.4 Support people and the Light
- A new `TOWERS` entry (owner B) flagged as support (my call: placement, selling and the grid check all
  read `TOWERS[key]`, so a separate config group would need every one of them changed):
  `light: { name: 'Light', price: 50, limit: null, range: 0, damage: 0, fireMs: 0, mode: 'support', support: true, color: 0xfff2a8 }`.
  Support people are placed, selected and sold exactly like other people (same grid, same Sell rules) and
  live in `gameState.towers`; code tells them apart by `def.support`.
- Combat, targeting, the Talent Manager buff and perks **skip** support people. They have no range ring.
- Always unlocked; affected by the hiring discount.
- **Shop:** a "SUPPORT" header below HIRE with one Light button (same row style). The HIRE rows shrink as
  needed so everything still fits above Give up. Tooltip: "Lights up the office. (Effect coming soon.)"
- Sprite: a placeholder (tinted circle / existing generic shape) until art exists.

### 3.5 Manual
- A **? Manual** button in the office (next to START RUN). Opens a full-screen panel in `HubScene` with two
  tabs, **Controls** and **Cheats**, closed by ✕ or `Esc`. No manual during a run.
- **Controls:** hire (click person, click floor); select a person to see Sell (between waves only);
  abilities (click or `1 2 3`, then click the map; `Esc` cancels); arrow keys scroll the map; 1× / 2× speed;
  Normal vs Elite waves; perk pick every 5th wave; Give up (two clicks); ⛶ fullscreen.
- **Cheats:** "Type these anywhere during a run — no text box needed. A run with a cheat earns no more
  warrants." Then every entry of `CHEATS` with its phrase and a plain effect line, plus `jailbreak`
  (office only: unlocks everything, +99 warrants).
- Effect lines are added as a `manual` field on each `CHEATS` entry, and a test fails if any cheat has
  none, so a new cheat can't be missing from the manual. Text is built by a pure, tested function.

### 3.6 Bestiary (added later by the product owner)
- A **📖 Bestiary** button in the office (next to **? Manual**) opens a panel listing every enemy type in
  `ENEMIES` (404 Ghost, Support Ticket, Legacy System, Deadline): sprite, name, and **how many you have
  defeated in total**. A type never defeated shows a dark silhouette, `???` and `0`.
- Counts are lifetime, saved in progress as `bestiary: { bug: 12, … }` (unknown keys / non-integers dropped
  by `clean()`). Fake `hallucinate` bugs don't count (same rule as `kills`); `clear context` removes
  without killing, so it doesn't count. Kills in a cheated run **do** count (my call: the bestiary is a
  record, not a reward). Elite traits are not tracked separately.
- During a run, `gameState.killsByType` counts real kills per type; run progress adds them to the saved
  bestiary on every `wave-cleared` and on `game-over` (only the part not yet saved, so nothing is counted twice).
- `Reset…` wipes it with everything else; `jailbreak` does not change it.

## 4. Approaches

Each part extends an existing mechanism, so there was one sensible way per part:
- **Unlocks in the progress store** (chosen) vs. deriving unlocks from levels or a separate storage key —
  rejected: the store is already versioned, guarded and cleaned; a second key could drift.
- **Support as `towers` entries with a flag** (chosen) vs. a separate list — rejected: placement, selection,
  sell and the grid check all read `gameState.towers`; a second list would duplicate all of it.
- **Manual as a panel in `HubScene`** (chosen) vs. a separate scene — a scene adds routing for a static
  page; the hub already rebuilds its view on every change.
- **One global discount** (chosen) vs. per person — five more rows in the office for little gain.

## 5. Left to the builder

- Exact layout of the office People row and the manual panel; placeholder Light sprite.
- Whether the progress `VERSION` bumps or `clean()` simply accepts the new fields (old saves must keep working either way).
- Splitting the work over owners A–D following existing config sections.
