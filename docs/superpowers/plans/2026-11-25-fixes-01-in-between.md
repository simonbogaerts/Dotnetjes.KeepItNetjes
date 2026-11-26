# In-Between Fixes (round 1) Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Four balance/UX fixes on top of phase 3: hover tooltips for every person in the shop, a perk only
every 5th wave, a weaker Coffee machine perk (+10 % dev fire rate instead of +25 %), and faster wave scaling.

**Architecture:** Each fix is one small task in the owner's existing files. Numbers go into `config.js`
(owner's section); logic changes stay in the pure modules (`run.js`, `endless.js`) so Vitest covers them.
The tooltip text is a pure function (`src/ui/tooltipText.js`); the Phaser box is wired in `shop.js`.

**Tech Stack:** Phaser 3.90.0, Vite 6.3.5, Vitest 3.2.4 (unchanged).

**Spec:** this list from the product owner (no separate spec doc):
1. Tool tips for what every one (every person) does.
2. Only get an upgrade (perk pick) every 5 rounds instead of every round.
3. Dev attack-speed perk bonus from 25 % to 10 %.
4. Scale the waves quicker.

## Global Constraints

- All phase 3 overview constraints hold (`2026-11-25-p3-00-overview.md`): own config section only,
  pure logic in Vitest, Phaser wiring checked with `npm run dev`, every UI object pinned (`pinNew`),
  no letter-key shortcuts, small commits, `git pull --rebase` before push.
- Branch from `main` per task: `fix-tooltips` (C), `fix-perk-cadence` (D, Tasks 2+3), `fix-wave-scaling` (A).
- Warrants are still earned **every** cleared wave — only the perk offer moves to every 5th wave.
- Kill rewards and start money (€300, 10 lives) are untouched.
- Coffee machine uses `mult: 0.9`, the same convention as Overtime ("fires 10 % faster" = interval × 0.9).

## Review Focus

1. **Next wave stuck after a non-5th wave** — `perkPending` must stay `false` on waves 1–4, 6–9 …; otherwise the shop's Next wave button never unlocks. (Task 2 test: `no offer and not pending on wave 4`.)
2. **Perk offer on the run-ending wave** — game over on wave 5 must not open the picker (existing `no perk offer after the run is over` test, moved to wave 5).
3. **Tooltip left behind** — hovering a button then starting a wave, opening the perk picker or game over must not leave a box floating; pointerout hides it, and the box sits below the perk picker's depth (1980).
4. **Tooltip stats stale** — the shown range/damage/rate must reflect current perks and levels at hover time (computed on `pointerover`, not on create). (Task 1 test: `uses perks`.)
5. **Tooltip off-screen** — the box sits left of the 192 px panel over the map and is clamped to `GAME_HEIGHT` for the bottom (CEO) row.

---

### Task 1: Person tooltips in the shop (owner C)

**Files:**
- Create: `src/ui/tooltipText.js`
- Create: `tests/ui/tooltipText.test.js`
- Modify: `src/ui/shop.js` (`makeButton` hover handlers and the HIRE `people` map, as of the C10 shop rework)

**Interfaces:**
- Produces: `ROLE_BLURBS` (`{ dev, hr, bm, tm, ceo }` → string) and
  `personTooltip(key, state) -> { title: string, lines: string[] }` in `src/ui/tooltipText.js`.
- Consumes: `towerStats(state, key)` from `src/people/stats.js` (→ `{ range, damage, fireMs, splash, buff }`), `TOWERS` from config.

Exact blurbs (copy):
- dev: `Fast single-target shooter. Cheap, steady damage.`
- hr: `Hits every enemy in range at once.`
- bm: `Long range, slow, heavy hits.`
- tm: `Serves wine: people in range deal more damage. Does not attack.`
- ceo: `Strong, fast and long range.`

Lines, in order: blurb; stats line; `Only one allowed` when `TOWERS[key].limit === 1`; `€<price>`.
Stats line: attackers → `Range 110 · Damage 8 · 3.3 hits/s` (hits/s = `1000 / fireMs`, 1 decimal; damage rounded
to integer; range rounded); add ` · Splash 16 px` when `splash > 0`. Talent Manager → `Range 110 · Buff ×1.50`.

- [ ] **Step 1: Write the failing tests** in `tests/ui/tooltipText.test.js`

```js
const state = { progress: null, perks: [] };
it('dev, no perks', () => {
  expect(personTooltip('dev', state)).toEqual({
    title: 'Software Developer',
    lines: ['Fast single-target shooter. Cheap, steady damage.', 'Range 110 · Damage 8 · 3.3 hits/s', '€100'],
  });
});
it('talent manager shows buff and the limit', () => {
  expect(personTooltip('tm', state).lines).toEqual([ROLE_BLURBS.tm, 'Range 110 · Buff ×1.50', 'Only one allowed', '€300']);
});
it('uses perks', () => {
  expect(personTooltip('hr', { perks: ['team-building'] }).lines[1]).toMatch(/^Range 98 /); // 75 × 1.3 = 97.5 → 98
});
it('shows splash when levelled', () => {
  expect(personTooltip('bm', { progress: { levels: { bm: { splash: 1 } } }, perks: [] }).lines[1]).toContain('Splash 16 px');
});
it('every role has a blurb', () => {
  expect(Object.keys(ROLE_BLURBS).sort()).toEqual(Object.keys(TOWERS).sort());
});
```

- [ ] **Step 2: Run** `npx vitest run tests/ui/tooltipText.test.js` — Expected: FAIL (module not found).
- [ ] **Step 3: Implement `personTooltip`** in `src/ui/tooltipText.js` from the rules above.
- [ ] **Step 4: Run** the same command — Expected: PASS.
- [ ] **Step 5: Wire the box in `shop.js`.** One tooltip container created inside `createShop` (already
  inside GameScene's `pinNew`), depth 1500, hidden by default: dark rectangle (`COLORS.uiBar`, gold
  `COLORS.uiAccent` 1 px edge), gold title 12 px, lines 11 px monospace, word-wrap 200 px, width 216 px.
  Position: right edge at `MAP_WIDTH - 6`, top aligned with the hovered button, clamped so the bottom stays
  ≤ `GAME_HEIGHT - 6`. Add optional `tooltip: () => ({ title, lines })` to `makeButton`'s options; on
  `pointerover` call it and show, on `pointerout` hide. Only the five hire buttons pass it
  (`tooltip: () => personTooltip(key, gameState)`). Also hide on `wave-changed`, `perk-offer` and `game-over`.
  The bottom hint line keeps its current text.
- [ ] **Step 6: Check in the browser** — `npm run dev`; hover each of the 5 hire buttons: box appears left of
  the panel, fully on screen (also for CEO), disappears on mouse-out; pick Team building, hover HR → range
  changed; pan the camera with arrow keys → the box does not scroll.
- [ ] **Step 7: Run** `npm test` — Expected: all pass. **Commit** `feat(ui): person tooltips in the shop`.

---

### Task 2: Perk pick every 5th wave (owner D)

**Files:**
- Modify: `src/config.js` Section D (`META`, `PERKS` comment)
- Modify: `src/meta/run.js` (`wave-cleared` handler)
- Modify: `tests/meta/run.test.js`

**Interfaces:**
- Produces: `META.perkEvery = 5`. A `perk-offer` is emitted only when `n % META.perkEvery === 0`; on other
  waves `perkPending` stays `false` and nothing about perks is emitted. Warrant logic is unchanged.

- [ ] **Step 1: Update tests.** In `run.test.js` every test that expects an offer clears wave 5 (then 10, 15
  for the stacking / two-pick tests) instead of 1/2. Add:

```js
it('perk only every 5th wave', () => { expect(META.perkEvery).toBe(5); });
it('no offer and not pending on wave 4, but warrants still count', () => {
  clear(4);
  expect(emitsOf(scene, 'perk-offer')).toHaveLength(0);
  expect(state.perkPending).toBe(false);
  expect(saved().warrants).toBe(1);
});
it('offers on 5 and 10, not 6–9', () => {
  [5, 6, 7, 8, 9, 10].forEach((n) => { clear(n); if (offered) scene.events.emit('perk-pick', offered[0]); offered = null; });
  expect(emitsOf(scene, 'perk-offer')).toHaveLength(2);
});
```
  The game-over test becomes `state.endGame(); clear(5);` → no offer.
- [ ] **Step 2: Run** `npx vitest run tests/meta/run.test.js` — Expected: the new tests FAIL.
- [ ] **Step 3: Implement.** Add `perkEvery: 5` to `META`; in `run.js` return before rolling when
  `n % META.perkEvery !== 0`. Update the comments in `run.js` header and above `PERKS` ("after every 5th cleared wave").
- [ ] **Step 4: Run** `npm test` — Expected: all pass.
- [ ] **Step 5: Check in the browser** — waves 1–4 end without the picker and Next wave unlocks; wave 5 shows it.
- [ ] **Step 6: Commit** `balance(meta): perk pick every 5th wave`.

---

### Task 3: Coffee machine +10 % instead of +25 % (owner D)

**Files:**
- Modify: `src/config.js` Section D (`PERKS` coffee-machine entry)
- Modify: `tests/meta/perks.test.js:19`

- [ ] **Step 1: Update the test** to `expect(perkById('coffee-machine')).toMatchObject({ text: 'Developers fire 10 % faster', mods: [{ role: 'dev', stat: 'fireMs', mult: 0.9 }] });`
- [ ] **Step 2: Run** `npx vitest run tests/meta/perks.test.js` — Expected: FAIL.
- [ ] **Step 3: Change** the entry to `text: 'Developers fire 10 % faster'`, `mult: 0.9`.
- [ ] **Step 4: Run** `npm test` — Expected: all pass (`stats.test.js` reads the mult from config).
- [ ] **Step 5: Commit** `balance(meta): coffee machine +10 % dev fire rate` (same branch as Task 2).

---

### Task 4: Faster wave scaling (owner A)

**Files:**
- Modify: `src/config.js` Section A (`ENDLESS`)
- Modify: `src/world/endless.js`
- Modify: `tests/world/endless.test.js`

**Interfaces:**
- Produces: `ENDLESS = { hpStep: 0.35, bossEvery: 5, bugPerWave: 3, ticketPerWave: 3, legacyPerWave: 1 }`.
  `generateWave(n)` (n ≥ 5) → groups `bug: 4 + 3n`, `ticket: 3n − 3`, `legacy: n`, Deadline every 5th wave,
  `hpMultiplier: 1 + 0.35 × (n − 5)`. Signature unchanged, so `waves.js` and `runRules.test.js` need no change.

Old vs new (bug / ticket / legacy · HP×): wave 5: 14/10/3 ·1.0 → 19/12/5 ·1.0; wave 10: 24/20/8 ·2.0 →
34/27/10 ·2.75; wave 20: 44/40/18 ·4.0 → 64/57/20 ·6.25. These are starting values — tune in playtest by
changing only `ENDLESS`.

- [ ] **Step 1: Update tests**: config test → the new `ENDLESS` object; the wave-6 test → `[22, 15, 6, 0]` and
  HP `1.35`; wave-10 test HP `2.75`; add `wave 5: 19 bugs, 12 tickets, 5 legacy, one Deadline`; add
  `scales faster than before: wave 10 has ≥ 70 enemies and HP ≥ ×2.5`. Keep the "a Deadline every 5th wave"
  and "gets harder every wave" tests as they are.
- [ ] **Step 2: Run** `npx vitest run tests/world/endless.test.js` — Expected: FAIL.
- [ ] **Step 3: Implement** in `endless.js` reading the per-wave counts from `ENDLESS`; fix the header comment
  ("wave 5 and up").
- [ ] **Step 4: Run** `npm test` — Expected: all pass.
- [ ] **Step 5: Check in the browser** — play to wave 6 on the pizzeria map: noticeably more enemies than before, no errors in the console.
- [ ] **Step 6: Commit** `balance(world): waves scale faster`.

---

## Integration

All three branches touch different config sections and files (`shop.js`/`tooltipText.js`, `run.js`/`META`/`PERKS`,
`endless.js`/`ENDLESS`), so they merge independently. After all are on `main`: `npm test`, then one playtest to
wave 10 checking tooltips, the wave-5/10 perk picks, and whether the new scaling feels right.
