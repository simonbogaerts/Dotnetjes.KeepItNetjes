# Unlocks, Support, Manual Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Splash only for HR, people unlocked with warrants (Developers free), a warrant-bought hiring
discount, an inert Light in a new SUPPORT shop section, a user manual and a bestiary in the office.

**Architecture:** All persistent changes go through D's progress store (`src/meta/progress.js`, pure, one
`localStorage` blob). Run-time buying reads the store through two pure helpers (`isPersonUnlocked`,
`hirePrice`) used by `canBuy`, placement, shop and tooltip. The Light is a `TOWERS` entry with
`support: true` that combat and the TM buff skip. The manual is a panel in `HubScene` fed by a pure text module.

**Tech Stack:** Phaser 3.90.0, Vite 6.3.5, Vitest 3.2.4 (unchanged).

**Spec:** `docs/superpowers/specs/2026-11-25-unlocks-support-manual-design.md`

## Global Constraints

- Phase 3 overview constraints hold (`2026-11-25-p3-00-overview.md`): own config section, pure logic in
  Vitest, Phaser wiring checked with `npm run dev`, UI pinned with `pinNew`, small commits, `git pull --rebase` before push.
- **No letter-key shortcuts.** The manual opens by click; `Esc` may close it.
- Progress stays `version: 1`; old saves must load without error (new fields default; `clean()` accepts them).
- Unlock costs: HR **3**, BM **4**, TM **6** (needs hr, bm), CEO **10** (needs hr, bm, tm). Developer and Light always unlocked.
- Hiring discount: 3 levels, warrants **2 / 4 / 6**, **−10 % per level**, price `Math.round(price × (1 − 0.1 × level))`.
- Light: `price: 50`, no effect, no unlock, discounted like everyone.
- Splash refund per saved splash level: 1 → **2**, 2 → **6**, 3 → **12** warrants.

## Review Focus

1. **Locked person still placeable** — a locked key sent via `shop-select` (e.g. from an old listener) must not place: `canBuy` returns `locked` and placement checks it. (Task 3 test: `locked beats money and limit`.)
2. **Old save with splash and other levels** — loads, refunds once, keeps other levels, and a second load of the saved result gives no extra warrants. (Task 1 test: `refund is not paid twice`.)
3. **Sell refund after a discount** — `tower.spent` is the discounted price, so selling a €70 Developer gives €17, not €25. (Task 3 test.)
4. **Light buffed or shooting** — a Light next to a Talent Manager shows no 🍷 and never emits `tower-shot`. (Task 5 test.)
5. **Garbage `people` / `discount` in storage** — `{ people: { ceo: 'yes', boss: true }, discount: 99 }` loads as `{ people: {}, discount: 3 }`. (Task 2 test.)

---

### Task 1: Splash only for HR (+ refund)

**Files:**
- Modify: `src/config.js` (Section B `STATS`: delete `splash`; Section D `META.roleStats`: drop `'splash'` from dev, bm, ceo)
- Modify: `src/people/stats.js`, `src/people/combat.js`, `src/meta/hubText.js`, `src/ui/tooltipText.js`, `src/meta/progress.js`
- Test: `tests/people/stats.test.js`, `tests/people/combat.test.js`, `tests/meta/hubText.test.js`, `tests/meta/progress.test.js`, `tests/ui/tooltipText.test.js`

**Interfaces:**
- Produces: `effectiveStats(...)` → `{ range, damage, fireMs, buff }` (no `splash` key). `splashTargets` is deleted; `shoot` hits only the main target (single) or everyone in range (area).
- `loadProgress` refunds saved `levels.<role>.splash` levels as listed in Global Constraints.

- [ ] **Step 1: Update tests.** Delete the `splashTargets` and `shoot (splash)` describes and the splash
  stats/hint/tooltip tests; `effectiveStats('dev')` equals `{ range, damage, fireMs, buff: 0 }`; the
  roleStats config expectation in `progress.test.js:20` loses `'splash'`. Add to `progress.test.js`:

```js
it('splash levels are refunded on load', () => {
  const saved = { ...freshProgress(), warrants: 1, levels: { dev: { splash: 2, range: 1 }, bm: { splash: 3 } } };
  const p = loadProgress(memory({ [KEY]: JSON.stringify(saved) }));
  expect(p.warrants).toBe(1 + 6 + 12);
  expect(p.levels).toEqual({ dev: { range: 1 } });
});
it('refund is not paid twice', () => {
  const once = loadProgress(memory({ [KEY]: JSON.stringify({ ...freshProgress(), levels: { ceo: { splash: 1 } } }) }));
  expect(loadProgress(memory({ [KEY]: JSON.stringify(once) })).warrants).toBe(2);
});
```
  And in `combat.test.js`: `a single-target shot never hits a neighbour` (dev with `effectiveStats('dev')`, two enemies 10 px apart → only the target loses HP).
- [ ] **Step 2: Run** `npm test` — Expected: the new tests FAIL.
- [ ] **Step 3: Implement.** Remove splash from config, `stats.js` (`MOD_STATS` too), `combat.js`, `hubText.statHint`, `tooltipText.statsLine`. In `progress.js` `clean()`, sum `META.levelCosts.slice(0, level)` for every saved `splash` level into `warrants` before the level filter drops it.
- [ ] **Step 4: Run** `npm test` — Expected: all pass.
- [ ] **Step 5: Commit** `balance: splash only for HR, refund splash levels`.

---

### Task 2: Person unlocks and hiring discount in the progress store

**Files:**
- Modify: `src/config.js` Section D (`META.unlocks`, `META.discount`)
- Modify: `src/meta/progress.js`
- Test: `tests/meta/progress.test.js`

**Interfaces:**
- Config: `META.unlocks = { hr: { cost: 3, needs: [] }, bm: { cost: 4, needs: [] }, tm: { cost: 6, needs: ['hr', 'bm'] }, ceo: { cost: 10, needs: ['hr', 'bm', 'tm'] } }`, `META.discount = { costs: [2, 4, 6], perLevel: 0.1 }`.
- `freshProgress()` → `{ version: 1, warrants: 0, levels: {}, abilities: {}, people: {}, discount: 0, bestWave: 0 }`.
- `isPersonUnlocked(progress, key) -> boolean` — `true` when `key` is not in `META.unlocks` or `progress` is null/undefined, else `progress.people[key] === true`.
- `unlockPerson(progress, key) -> { ok, reason: null | 'owned' | 'needs' | 'warrants', progress }` — checked in that order; a key not in `META.unlocks` is `'owned'`.
- `buyDiscount(progress) -> { ok, reason: null | 'max' | 'warrants', progress }`.
- `hirePrice(key, progress) -> number` — `Math.round(TOWERS[key].price × (1 − perLevel × (progress?.discount ?? 0)))`.
- `unlockEverything` also sets every `META.unlocks` key in `people` and `discount: 3`.

- [ ] **Step 1: Write failing tests:**

```js
it('fresh: only Developers (and Light)', () => {
  const p = freshProgress();
  expect(['dev', 'light', 'hr', 'bm', 'tm', 'ceo'].map((k) => isPersonUnlocked(p, k))).toEqual([true, true, false, false, false, false]);
});
it('unlock order: TM needs HR and BM, CEO needs TM', () => {
  let p = { ...freshProgress(), warrants: 30 };
  expect(unlockPerson(p, 'tm')).toMatchObject({ ok: false, reason: 'needs' });
  p = unlockPerson(unlockPerson(p, 'hr').progress, 'bm').progress;
  expect(unlockPerson(p, 'ceo')).toMatchObject({ ok: false, reason: 'needs' });
  p = unlockPerson(p, 'tm').progress;
  p = unlockPerson(p, 'ceo').progress;
  expect(p.warrants).toBe(30 - 3 - 4 - 6 - 10);
  expect(unlockPerson(p, 'ceo')).toMatchObject({ ok: false, reason: 'owned' });
});
it('not enough warrants', () => { expect(unlockPerson({ ...freshProgress(), warrants: 2 }, 'hr')).toMatchObject({ ok: false, reason: 'warrants' }); });
it('discount: 2/4/6 warrants, then max; prices drop 10 % per level', () => {
  let p = { ...freshProgress(), warrants: 12 };
  for (let i = 0; i < 3; i++) p = buyDiscount(p).progress;
  expect(p).toMatchObject({ warrants: 0, discount: 3 });
  expect(buyDiscount(p)).toMatchObject({ ok: false, reason: 'max' });
  expect([hirePrice('dev', p), hirePrice('ceo', p), hirePrice('light', p), hirePrice('dev', null)]).toEqual([70, 350, 35, 100]);
});
it('garbage people / discount are cleaned', () => {
  const raw = { ...freshProgress(), people: { ceo: 'yes', boss: true, hr: true }, discount: 99 };
  expect(loadProgress(memory({ [KEY]: JSON.stringify(raw) }))).toMatchObject({ people: { hr: true }, discount: 3 });
});
it('an old save without people / discount loads with defaults', () => { /* save without the two keys → people {}, discount 0 */ });
it('jailbreak unlocks every person and maxes the discount', () => { /* unlockEverything → people all 4 true, discount 3 */ });
```
  (`hirePrice('light', …)` needs Task 5's config entry; if Task 5 is not merged yet, use `bm` → 140 instead.)
- [ ] **Step 2: Run** `npx vitest run tests/meta/progress.test.js` — Expected: FAIL.
- [ ] **Step 3: Implement** the config and functions above; `clean()` keeps `people[key] === true` for `META.unlocks` keys only and clamps `discount` to `0..META.discount.costs.length`.
- [ ] **Step 4: Run** `npm test` — Expected: all pass.
- [ ] **Step 5: Commit** `feat(meta): person unlocks and hiring discount`.

---

### Task 3: Locks and discounted prices in a run

**Files:**
- Modify: `src/people/rules.js`, `src/people/placement.js`, `src/ui/shopState.js`, `src/ui/shop.js` (HIRE labels/hints), `src/ui/tooltipText.js` (price line)
- Test: `tests/people/rules.test.js`, `tests/ui/shopState.test.js`, `tests/ui/tooltipText.test.js`, `tests/people/sell.test.js`

**Interfaces:**
- Consumes: `isPersonUnlocked`, `hirePrice` (Task 2).
- `canBuy(key, money, towers, progress = null) -> { ok, reason: null | 'locked' | 'limit' | 'money' }` — order locked → limit → money; money compares to `hirePrice(key, progress)`. Existing 3-argument calls behave as before.
- `buttonState(key, { money, towers, progress })` → adds `'locked'`.
- Placement passes `state.progress` to `canBuy`, spends `hirePrice(placing, state.progress)` and stores it as `tower.spent`.
- `personTooltip` price line: `€<hirePrice>`.

- [ ] **Step 1: Write failing tests:**

```js
it('locked beats money and limit', () => {
  expect(canBuy('ceo', 9999, [{ key: 'ceo' }], freshProgress())).toEqual({ ok: false, reason: 'locked' });
});
it('discounted price decides affordability', () => {
  const p = { ...freshProgress(), discount: 3 };
  expect(canBuy('dev', 70, [], p).ok).toBe(true);
  expect(canBuy('dev', 69, [], p)).toEqual({ ok: false, reason: 'money' });
});
it('shop: locked button state', () => { expect(buttonState('hr', { money: 999, towers: [], progress: freshProgress() })).toBe('locked'); });
it('sell refunds 25 % of the discounted price', () => { expect(sellRefund({ spent: 70 })).toBe(17); });
it('tooltip shows the discounted price', () => {
  expect(personTooltip('dev', { perks: [], progress: { ...freshProgress(), discount: 1 } }).lines.at(-1)).toBe('€90');
});
```
- [ ] **Step 2: Run** `npm test` — Expected: new tests FAIL.
- [ ] **Step 3: Implement.** Shop HIRE button for `'locked'`: label `🔒 <cost>🎫`, disabled, hint `<name>: unlock in the office`; other labels show `€<hirePrice>`.
- [ ] **Step 4: Run** `npm test` — Expected: all pass.
- [ ] **Step 5: Browser check** — `npm run dev` with a fresh save (Reset in the office): only Developer is hireable; HR/BM/TM/CEO show 🔒 and cost; clicking them does nothing.
- [ ] **Step 6: Commit** `feat(people): locked people and discounted hiring in a run`.

---

### Task 4: Office — unlock People and Hiring discount

**Files:**
- Modify: `src/scenes/HubScene.js`, `src/meta/hubText.js`
- Test: `tests/meta/hubText.test.js`

**Interfaces:**
- Consumes: `unlockPerson`, `buyDiscount`, `isPersonUnlocked` (Task 2).
- `personUnlockText(key, progress) -> string` — `'Developer ✔'` / `'HR (3 🎫)'` / `'Talent M. (needs HR, Business M.)'` (names from `ROLE_NAMES`; `needs` lists only the missing ones).
- `discountText(level) -> string` — `'Hiring −10 % ●○○ 4🎫'`, `'Hiring −30 % ●●● MAX'`, level 0 → `'Hiring −0 % ○○○ 2🎫'`.
- `REFUSED` gains `needs: 'Unlock the people it needs first'` and `locked: 'Unlock this person first'`.

- [ ] **Step 1: Write failing tests** for `personUnlockText` (dev ✔, hr cost, tm needs with only missing names, unlocked ✔) and `discountText` (0, 1, 3).
- [ ] **Step 2: Run** `npx vitest run tests/meta/hubText.test.js` — Expected: FAIL.
- [ ] **Step 3: Implement** the text helpers, then the hub: a "People" row (dev, hr, bm, tm, ceo) above the stat rows, clickable → `unlockPerson`; stat rows of a locked person drawn dimmed (`DIM`) and clicking shows `REFUSED.locked` without buying; a "Hiring discount" row under Abilities → `buyDiscount`. Shift the existing rows down as needed; everything must fit in 512 px height.
- [ ] **Step 4: Run** `npm test` — Expected: all pass.
- [ ] **Step 5: Browser check** — fresh save + `jailbreak`-free play: unlock HR (3), BM (4), then TM becomes clickable, then CEO; discount levels raise and shop prices drop in the next run; old levels on a locked person stay dimmed.
- [ ] **Step 6: Commit** `feat(meta): office unlocks people and hiring discount`.

---

### Task 5: Light — the first (inert) support person

**Files:**
- Modify: `src/config.js` Section B (`TOWERS.light`), `src/people/towers.js` (shot loop), `src/people/placement.js` (`refreshBuffs`), `src/ui/shop.js` (SUPPORT section), `src/ui/tooltipText.js`
- Test: `tests/people/combat.test.js` (or a new `tests/people/support.test.js`), `tests/ui/tooltipText.test.js`

**Interfaces:**
- `TOWERS.light = { name: 'Light', price: 50, limit: null, range: 0, damage: 0, fireMs: 0, mode: 'support', support: true, color: 0xfff2a8 }`.
- Support people are skipped by the shot loop (`tower.def.support` → `continue`) and by the buff (`tower.buffed = !tower.def.support && isBuffed(...)`).
- `ROLE_BLURBS.light = 'Lights up the office. (Effect coming soon.)'`; stats line for support: `No effect yet`.

- [ ] **Step 1: Write failing tests:** `shoot(light, towers, enemies)` is never called for a light — test via `createPeople`'s update with `fakeScene`: a Light with an enemy on its tile emits no `tower-shot`; a Light beside a TM has `buffed === false` after `tower-placed`; `personTooltip('light', …)` → `{ title: 'Light', lines: [blurb, 'No effect yet', '€50'] }`.
- [ ] **Step 2: Run** `npm test` — Expected: FAIL.
- [ ] **Step 3: Implement.** Shop: HIRE lists `TOWERS` entries without `support`; a `SUPPORT` header below it lists the support entries in the same row style (with tooltip). Shrink `ROW_H` (40 → 34 suggested) so HIRE + SUPPORT + ABILITIES · SELL + wave buttons + Give up + hint line fit in 512 px. Placeholder sprite = `makeSprite` fallback rectangle in `color`.
- [ ] **Step 4: Run** `npm test` — Expected: all pass.
- [ ] **Step 5: Browser check** — Light can be placed (€50, or discounted), selected, sold between waves; enemies walk past it untouched; nothing overlaps in the panel.
- [ ] **Step 6: Commit** `feat(people): Light support person (no effect yet)`.

---

### Task 6: User manual in the office

**Files:**
- Modify: `src/ui/cheats.js` (a `manual` line per cheat)
- Create: `src/meta/manualText.js`, `tests/meta/manualText.test.js`
- Modify: `src/scenes/HubScene.js` (**? Manual** button + panel)

**Interfaces:**
- `CHEATS[i].manual: string` (plain effect). Values (numbers from config where they exist):
  money `Budget +€10000.` · vibe `Developers deal ×4 damage for the rest of the run.` · clear `Removes every enemy on the map.` ·
  hallucinate `10 fake bugs walk the route.` · ratelimit `Enemies move at half speed for 10 s.` ·
  mercedes `A car drives every route and hits everything — money −€500 and all lives but 1.` · agi `You can't lose this run.`
- `manualPages() -> { controls: string[], cheats: { phrase: string, text: string }[], cheatsIntro: string }` — cheats = every `CHEATS` entry plus `{ phrase: 'jailbreak', text: 'Office only: unlocks everything, +99 warrants.' }`; `cheatsIntro` = `Type these anywhere during a run — no text box needed. A run with a cheat earns no more warrants.`
- Controls lines (in order): hire (click a person, then the floor; right-click cancels); click a placed person to select, Sell between waves only; abilities: click or `1 2 3`, then click the map, `Esc` cancels; arrow keys scroll the map; 1× / 2× speed; from wave 5: Normal pays gold, Elite pays extra warrants; pick a perk every 5th wave; Give up = two clicks within 3 s; ⛶ (page corner) = fullscreen.

- [ ] **Step 1: Write failing tests:** every `CHEATS` entry has a non-empty `manual`; `manualPages().cheats` has `CHEATS.length + 1` entries with `jailbreak` last; `controls` has 9 lines and none mentions a letter key.
- [ ] **Step 2: Run** `npx vitest run tests/meta/manualText.test.js` — Expected: FAIL.
- [ ] **Step 3: Implement** the text, then the hub: a `? Manual` button left of START RUN (hint "Controls and cheats"); clicking opens a full-screen panel (depth above the view, shade blocks clicks) with tabs **Controls** / **Cheats** and ✕; `Esc` closes it. Opening it does not reset `keyBuffer` behaviour (typing `jailbreak` while it is open still works).
- [ ] **Step 4: Run** `npm test` — Expected: all pass.
- [ ] **Step 5: Browser check** — open, switch tabs, close with ✕ and `Esc`; all 8 cheats listed; text fits without overflow.
- [ ] **Step 6: Commit** `feat(meta): user manual in the office`.

---

### Task 7: Bestiary in the office

**Files:**
- Modify: `src/state.js` (`killsByType: {}`), `src/world/enemies.js` (count per type next to `kills`)
- Modify: `src/meta/progress.js` (`bestiary` field, `addKills`), `src/meta/run.js` (save on `wave-cleared` and `game-over`)
- Create: `src/meta/bestiaryText.js`, `tests/meta/bestiaryText.test.js`
- Modify: `src/scenes/HubScene.js` (**📖 Bestiary** button + panel)
- Test: `tests/meta/progress.test.js`, `tests/meta/run.test.js`, `tests/world/enemies.test.js`

**Interfaces:**
- `gameState.killsByType: { [enemyType]: number }` — `+1` exactly where `kills += 1` happens (real kills only).
- `freshProgress()` gains `bestiary: {}`; `clean()` keeps only `ENEMIES` keys with positive integers.
- `addKills(progress, counts) -> progress` — adds per type, immutable.
- Run progress keeps `savedKills` (what it already added this run) and on `wave-cleared` **and** `game-over` adds `killsByType − savedKills`, saves, updates `savedKills`. This runs whether or not the run is cheated.
- `bestiaryRows(progress) -> { type, name, count, seen }[]` in `ENEMIES` order; `seen = count > 0`; `name` is `'???'` when not seen.

- [ ] **Step 1: Write failing tests:**

```js
// enemies.test.js
it('a real kill counts per type; a fake bug does not', () => { /* kill a ticket and a fake bug → killsByType { ticket: 1 } */ });
// progress.test.js
it('addKills adds per type', () => {
  expect(addKills({ ...freshProgress(), bestiary: { bug: 2 } }, { bug: 3, legacy: 1 }).bestiary).toEqual({ bug: 5, legacy: 1 });
});
it('garbage bestiary is cleaned', () => { /* { bug: -1, boss: 4, ticket: 2.5, legacy: 3 } → { legacy: 3 } */ });
// run.test.js
it('kills are saved on wave-cleared and game-over, never twice', () => {
  state.killsByType = { bug: 4 }; clear(1);
  state.killsByType = { bug: 6, ticket: 1 }; state.endGame();
  expect(saved().bestiary).toEqual({ bug: 6, ticket: 1 });
});
it('a cheated run still records kills', () => { state.cheated = true; state.killsByType = { bug: 2 }; clear(1); expect(saved().bestiary).toEqual({ bug: 2 }); });
// bestiaryText.test.js
it('rows in ENEMIES order, unseen as ???', () => {
  expect(bestiaryRows({ ...freshProgress(), bestiary: { ticket: 7 } })).toEqual([
    { type: 'bug', name: '???', count: 0, seen: false },
    { type: 'ticket', name: 'Support Ticket', count: 7, seen: true },
    { type: 'legacy', name: '???', count: 0, seen: false },
    { type: 'deadline', name: '???', count: 0, seen: false },
  ]);
});
```
  (In `run.test.js`, `cheated` currently returns before saving: the bestiary save must not depend on that branch.
  The existing test `after a cheat: no warrants, nothing saved` changes to: no warrants added, `warrants-earned`
  not emitted, saved `warrants` still 0 — a save for the bestiary is now allowed.)
- [ ] **Step 2: Run** `npm test` — Expected: the new tests FAIL.
- [ ] **Step 3: Implement** the counting, store, run-progress save and text helper.
- [ ] **Step 4: Implement the panel** in `HubScene`: `📖 Bestiary` button next to `? Manual`; full-screen panel like the manual (shade, ✕, `Esc`), one row per enemy: sprite via `makeSprite` (unseen: tinted black, alpha 0.6), name, `× count`.
- [ ] **Step 5: Run** `npm test` — Expected: all pass.
- [ ] **Step 6: Browser check** — fresh save: all `???`; play two waves, give up → bestiary shows bugs/tickets with the right counts; reload the page → counts kept.
- [ ] **Step 7: Commit** `feat(meta): bestiary in the office`.

---

## Order and integration

Task 1 and Task 2 first (both touch `META` and `progress.js` — do them in that order on one branch, or
rebase the second). Tasks 3 and 4 need Task 2. Task 5 is independent but touches `shop.js` like Task 3 —
whoever merges second rebases. Task 6 is independent. Task 7 touches `progress.js` (after Task 2) and the
same hub area as Task 6 (put the two buttons side by side). After all are on `main`: `npm test`, then a playtest
from a fresh save (Reset) through unlocking the CEO via `jailbreak`, plus one load of an old save with splash levels.
