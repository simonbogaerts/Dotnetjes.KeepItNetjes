# Plan C — Look & Sound Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Pixel art sprites, the shop and HUD, start/end overlays with restart, and all sound effects.

**Architecture:** `assets.js` owns every texture and the `makeSprite` fallback helper that A and B
use; `ui/*` builds the bottom bar and overlays from events only; `sound.js` is the only Howler user.
The one pure piece (shop button state) is unit-tested.

**Tech Stack:** Phaser 3.90.0, howler 2.2.4, Vitest 3.2.4.

**Spec:** `docs/superpowers/specs/2026-11-25-pizzeria-tower-defense-design.md` (sections 5.7, 5.8, 6)
— also read `docs/superpowers/plans/2026-11-25-00-overview.md`.

## Global Constraints

See the overview's Global Constraints. Your files: `src/ui/*`, `src/sound.js`, `src/assets.js`,
`public/assets/**`, `tests/ui/*`, Section C of `src/config.js`. Art: 32×32 PNG (wine icon 16×16),
free packs or hand-drawn (e.g. Piskel); no copied Pizza Hut logos. Sound: free 8-bit pack or jsfxr.

## Review Focus

1. **Browser audio lock** — no sound may play before the first click; the start overlay click must
   unlock audio (Howler does this on the first user gesture). Expected: sounds work right after
   "Click to start", and no console errors before it. → Task C3.
2. **Missing sprite or sound file** — the game must still run with placeholders/silence, not crash. → Task C1, C3.
3. **Shop button greying is stale** — must update on `money-changed` and `tower-placed`, including after a kill reward. → Task C2.
4. **Upgrade buttons when nothing or the Talent Manager is selected** — hidden for null, hidden/disabled for TM. → Task C2.
5. **Restart** — overlays, shop and HUD rebuild cleanly; Howl objects are not recreated each game. → Task C4.

---

### Task C1: Sprites + `makeSprite` (push within ~15 min — A and B depend on it)

**Files:**
- Modify: `src/assets.js`
- Create: `public/assets/sprites/*.png`

**Interfaces:**
- Produces: `preloadAssets(scene)` loads every PNG that exists in this list: `dev hr bm tm ceo bug ticket legacy deadline floor path table bell wine-icon` from `assets/sprites/<key>.png`.
- Produces: `makeSprite(scene, key, x, y, fallbackColor, size) -> GameObject` — `scene.add.image(x, y, key)` scaled to `size` when `scene.textures.exists(key)`, else `scene.add.rectangle(x, y, size, size, fallbackColor)`.

- [ ] **Step 1:** Implement `makeSprite` and the preload list. Avoid 404 noise: only list files you have actually added (comment out the rest).
- [ ] **Step 2: Browser check:** with no PNGs present the game looks exactly as before and the console is clean.
- [ ] **Step 3: Commit + push** — `"feat(ui): makeSprite helper"`. Tell A and B it's pushed.
- [ ] **Step 4:** Make/collect the sprites in priority order: `dev hr bm tm ceo` → `bug ticket legacy deadline` → `bell table floor path` → `wine-icon`. NexiosIT touch: people wear NexiosIT-coloured shirts/badges; Legacy System is a beige server on legs; Ticket says "URGENT!!!"; Deadline is a red clock.
- [ ] **Step 5:** Commit + push sprites in batches as they're ready — `"art: <which sprites>"`.

### Task C2: Shop and HUD

**Files:**
- Modify: `src/ui/shop.js`, `src/ui/hud.js`
- Create: `src/ui/shopState.js`
- Test: `tests/ui/shopState.test.js`

**Interfaces:**
- Consumes: `canBuy(key, money, towers)` (B1 — until B pushes it, use `money >= TOWERS[key].price`), `TOWERS`, `UPGRADES`, events `money-changed`, `tower-placed`, `tower-selected`, `wave-changed`, `wave-cleared`, `game-over`.
- Produces: `buttonState(key, gameState) -> 'available' | 'too-expensive' | 'limit-reached'`; events `shop-select` (key), `upgrade-buy` (`'sword' | 'wine'`), `next-wave`.

- [ ] **Step 1: Write tests:** `buttonState('dev', {money:1500, towers:[]})` → `'available'`; `('ceo', {money:100, towers:[]})` → `'too-expensive'`; `('ceo', {money:9999, towers:[{key:'ceo'}]})` → `'limit-reached'`.
- [ ] **Step 2:** `npm test` → FAIL. **Step 3:** implement via `canBuy`. **Step 4:** `npm test` → PASS.
- [ ] **Step 5:** Build the bottom bar (y from 576 to 640): HUD text left (`Budget: €… Lives: … Wave: n/5`), five person buttons (sprite/name + price) emitting `shop-select`, greyed per `buttonState` with a short label ("SOLD OUT" for limit), refreshed on `money-changed` and `tower-placed`.
- [ ] **Step 6:** Sword (€150) and Wine (€100) buttons: visible only while `tower-selected` holds a non-null tower whose key isn't `tm`; greyed if already owned or unaffordable; emit `upgrade-buy`.
- [ ] **Step 7:** "Next wave" button: enabled at start and on `wave-cleared`, disabled on `wave-changed` and `game-over`; emits `next-wave`.
- [ ] **Step 8: Browser check:** clicking Developer starts B's placement; the CEO button shows SOLD OUT after placing one; upgrade buttons appear only when a person is selected; Next wave disables during a wave.
- [ ] **Step 9: Commit + push** — `"feat(ui): shop and hud"`.

### Task C3: Sound effects

**Files:**
- Modify: `src/sound.js`
- Create: `public/assets/sfx/*.wav` (or `.mp3`)

**Interfaces:**
- Consumes events: `tower-placed`, `tower-shot`, `enemy-killed`, `enemy-leaked`, `tower-upgraded`, `game-over`; A's enemy hit is covered by `tower-shot`.
- Produces: `playSfx(name)` for names `place shoot hit enemyDie bellHit upgrade win lose`.

- [ ] **Step 1:** Add the 8 files and list them in `SFX_FILES`. Create each `Howl` once (module-level guard), so `initSound` on restart only re-wires events.
- [ ] **Step 2:** Wire `tower-upgraded` → `upgrade`. Throttle `shoot` to at most one play per 60 ms (many towers fire at once) and keep its volume ~0.25.
- [ ] **Step 3: Browser check:** silent before the first click, no console errors; after the click every listed moment plays its sound; renaming one file temporarily → that sound is silent, nothing crashes.
- [ ] **Step 4: Commit + push** — `"feat(sound): sfx via howler"`.

### Task C4: Overlays and restart

**Files:**
- Modify: `src/ui/overlays.js`

**Interfaces:**
- Consumes: `game-over` `{ won }`; A's shutdown cleanup (Task A4) for safe restart.

- [ ] **Step 1:** Start overlay: title "Pizza Hut Defense", subtitle "Protect the bell! — a NexiosIT production", "Click to start". The first click only closes the overlay (must not trigger placement).
- [ ] **Step 2:** End overlay: "You win! The bell is safe." / "The bell has fallen..." plus a **Restart** button calling `scene.scene.restart()`.
- [ ] **Step 3: Browser check:** win and lose screens show the right text; Restart gives a fresh game (€1500, 10 lives, wave 0/5) with a single HUD and working shop.
- [ ] **Step 4: Commit + push** — `"feat(ui): overlays and restart"`.
- [ ] **Step 5 (time left):** swap HUD text to a pixel font (e.g. Google Font "Press Start 2P" via `index.html` `<link>` — coordinate with A, who owns `index.html`), then join the integration playtest (plan A, Task A5).
