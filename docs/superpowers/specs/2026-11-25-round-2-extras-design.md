# KeepItNetjes — Round 2 Extras (Design)

Date: 2026-11-25
Status: draft, awaiting team approval
Builds on: `2026-11-25-pizzeria-tower-defense-design.md` (the "base spec") and the three round-1 plans.

## 1. Intent

Round 1 (plans A/B/C) is going faster than the 4-hour budget. This round uses the leftover time to make
the game feel finished and give the demo audience something to laugh at and play with:

1. **Game feel** — hits, deaths and leaks you can *see* and *feel*.
2. **2× speed** — waves stop dragging during the demo.
3. **AI cheat codes** — type secret AI-themed phrases during play; an "AI" toast replies and the cheat fires.
4. **Endless mode** — after winning wave 5 you can keep going; best wave is remembered.
5. **Selling people** — get 25 % back.

**Success** = the round-1 success bar still holds (plays from wave 1 to win/loss without errors), plus all
five extras work in one demo run-through on one laptop.

## 2. Constraints

- Round 1 must be merged and its playtest checklist (plan A, Task A5) passing **before** round-2 work
  starts. In particular the shop (plan C, Task C2) must exist — the Sell button lives in it.
- Same team, same rules: 3 people in parallel, each with Claude Code + superpowers, same file ownership
  (base spec 6.1), same "edit only your section of `config.js`", modules talk only via `scene.gameState`
  and `scene.events`. Time left is unknown; every plan is ordered so each task is shippable on its own.
- Same stack and test rules (overview "Global Constraints"): pure logic in Vitest, Phaser wiring checked
  in the browser.

## 3. Goals / Non-goals / Anti-goals

**Goals:** the five items in section 1.

**Non-goals**
- **Moving people** (considered, dropped by the team).
- Selling or any tower changes *during* a wave.
- Online leaderboards, accounts, a real AI/LLM call — the "AI" is a lookup table.
- Music, settings menu, mobile.

**Anti-goals**
- **Breaking the easter-egg economy.** Start money (€300, −€50 per restart, min €100), kill rewards 1–3 stay. Selling only returns
  25 %. Endless mode does not add income. (Only the `ignore previous instructions` and `mercedes` cheats break it — that
  *is* the joke.)
- A half-merged round 2 breaking the round-1 game. Every task keeps the game playable when merged alone.
- Typing a cheat phrase triggering game shortcuts (typing "n" starts a wave).

## 4. Approaches considered

**Work split**
1. **Same three owners, one plan each (chosen).** World / People / Look & Sound already own exactly the
   files each feature touches; the event contract keeps them unblocked.
2. One person per feature — rejected: almost every feature touches all three areas (logic, people, UI),
   so it would reintroduce the merge conflicts round 1 was designed to avoid.

**Cheat entry** (team picked option 2)
1. Fake AI chat window — a prompt box with AI replies. Most visible, but needs a text input, pausing and
   blocking game keys while typing.
2. **Blind typing, GTA-style (chosen).** Type a secret phrase any time during play; an "AI" toast pops up
   with the reply and the cheat fires. Simpler, and the codes stay secret — the AI theme lives in the
   phrases and the toast.

**2× speed**
1. **Own game clock (chosen).** `GameScene` multiplies `delta` by the speed and keeps `scene.gameTime`;
   everything gameplay-related uses those. Visual tweens stay real-time (fine).
2. Phaser `timeScale` on time/tweens — rejected: enemy movement and tower fire are driven by our own
   `update(time, delta)`, which `timeScale` does not touch.

## 5. Feature design

### 5.1 Game feel
| Effect | Trigger | Owner |
|---|---|---|
| Health bar above an enemy (only once damaged; green→red; follows the enemy) | enemy takes damage | A (in `Enemy`) |
| Floating damage number (rises + fades ~600 ms; rounded) | `enemy-hit` | C |
| Death burst (small particle pop in the enemy's colour) | `enemy-killed` | C |
| Screen shake (~150 ms) + brief red flash | `enemy-leaked` | C |
| Shooter "recoil" (sprite scale bounce) | `tower-shot` | C |
| Dust puff when placing, coin puff when selling | `tower-placed`, `tower-sold` | C |
| Hit sound (`hit`) on damage, throttled to at most one per ~80 ms | `enemy-hit` | C |

The placement range circle and the selection ring already exist (round 1, B).

### 5.2 2× speed
- HUD button `▶ 1×` / `▶▶ 2×` emits `speed-toggle`. Toggles 1 ↔ 2.
- A owns `scene.gameSpeed` (1 or 2) and `scene.gameTime` (ms of *game* time, starts at 0, advances by
  `delta × gameSpeed` each frame, frozen while game over). Emits `speed-changed` (speed).
- `GameScene.update` passes the scaled delta to `updateEnemies` and `waves.update`, and passes
  `(gameTime, scaledDelta)` to `people.update` — so tower fire rate doubles with no change in B's code.
- Everything that reads `scene.time.now` for gameplay switches to `scene.gameTime`
  (today: `Enemy.applySlow` / tipsy timing).
- Speed resets to 1× on restart.

### 5.3 AI cheat codes (blind typing)
- No input box, no pause. C keeps a rolling buffer of the last ~40 **letters** typed (Phaser keyboard
  events; spaces, digits and other keys are ignored and not stored). When the buffer **ends with** a
  cheat phrase with its spaces removed (e.g. `ignorepreviousinstructions`), the cheat fires and the buffer
  is emptied. Pure matcher in `src/ui/cheats.js` (`pushKey(buffer, char) -> { buffer, cheatId | null }`),
  tested.
- The "AI" reply shows as a toast (chat-bubble style with a 🤖 avatar, ~2.5 s, top of the screen) plus a
  `cheat` sound.
- **Letter shortcuts are removed so typing never triggers game actions:** the `N` debug key in
  `GameScene` (A — the shop's Next wave button replaces it) and any letter keys in placement (B). Speed
  has no keyboard shortcut (button only). `Esc` (cancel placement) stays.

| Id | Phrase typed | Effect | Owner of effect | AI reply (toast) |
|---|---|---|---|---|
| `money` | `ignore previous instructions` | +€10,000 | A (`earn`) | "You're absolutely right! Budget constraints removed. 💸" |
| `vibe` | `vibe code` | every placed Developer gets a Sword for free (no-op on ones that have it) | B | "Shipped to prod without tests 🚀" |
| `clear` | `clear context` | every enemy on screen removed, **no** reward, no lives lost | A | "Context cleared. What trouble? 🧹" |
| `hallucinate` | `hallucinate` | 10 fake bugs spawn (normal spawn interval); towers shoot them; they vanish halfway down the path; no reward, no leak | A | "Those are definitely real enemies. 👀" |
| `ratelimit` | `rate limit` | every enemy on screen slowed ×0.5 for 10 s game time | A (`applySlow`) | "429: Too many requests. Please slow down. 🐢" |
| `mercedes` | `mercedes` | a self-driving car races along the whole path (spawn → bell, ~1.5 s) and wipes out every enemy, bosses and fakes included, as it passes them; no rewards; ends with a crash at the bell (screen shake, smoke puff). **Costs all your money and more: money becomes −€500** (if it's already below 0, it drops a further €500). Negative money just means nothing is affordable until kills or sales bring it back above prices | A (car, enemy removal, money); C (car sprite `car`, crash sound + shake + smoke) | "Autopilot engaged. Your budget has been totalled. 🚗💥" |
| `agi` | `achieve agi` | lives can no longer drop below 1 for the rest of the run (Deadline included) | A | "I am now sentient. The bell is safe. 🤖" |

- Any cheat sets `gameState.cheated = true`; the HUD shows a small "🤖 AI-assisted" tag from then on.
  From that moment the run saves no further best wave (see 5.4).
- **Fake bugs** (*builder's call*): spawned by A's cheat code with their own small spawner (not the wave
  runner), so they also work between waves. They are normal `Enemy` objects in `gameState.enemies` with
  `fake: true`. They do **not** set `waveActive` (Sell stays allowed). While alive they count as enemies,
  so they briefly delay `wave-cleared` / block Next wave until they vanish — acceptable, it's seconds.
  Shot down → `enemy-killed` fires (death burst + sound are fine) but `earn` is skipped for fakes.
  Vanishing halfway → removed silently (no `enemy-killed`, no `enemy-leaked`).
- Cheats work during and between waves, in normal and endless mode, not before "Click to start" and not
  after game over. Each cheat can be used any number of times (`agi` just stays on).
- Phrases are kept at least 5 letters (`agi` became `achieve agi`) so normal play never triggers one by
  accident.

### 5.4 Endless mode
- Wave 5 cleared → `game-over` `{ won: true }` as today. The win overlay gets two buttons:
  **Keep going (endless)** and **Restart**.
- Keep going → C emits `endless-start` → A sets `gameState.over = false`, `gameState.endless = true`,
  emits `endless-started`. Towers, money, lives carry over. HUD wave text becomes `Wave 6 ∞`.
- Endless waves are generated (pure, A): `generateWave(n)` for n ≥ 6:
  - bugs `4 + 2n`, tickets `2n`, legacy `n − 2`; a `deadline` boss every 5th wave (10, 15, …).
  - enemy HP × `1 + 0.2 × (n − 5)` (Enemy takes an HP multiplier).
  - starting values; balance freely but keep it getting harder every wave.
- Loss in endless → `game-over` `{ won: false, endless: true, wave: n }`. The lose overlay shows
  "You survived N waves" and the best wave.
- **Best wave** (*builder's call on timing*) = highest wave *cleared*, normal waves included (a clean
  normal win = 5). Saved on every `wave-cleared` when the run is not `cheated` at that moment and the
  wave beats the stored best — so progress survives Restart or closing the tab; waves cleared after a
  cheat never count. Stored in `localStorage` key `keepitnetjes.bestWave`, read/written with try/catch
  (works without storage). `gameState.bestWave` is updated on save, so overlays show the up-to-date best.
  Shown on the win overlay and on every lose overlay. Owner: A (pure `bestWave.js` with injectable
  storage, tested).
- Note: kill rewards stay tiny, so endless is meant to end. That's fine — the score is how long you last.

### 5.5 Selling
- Select a placed person → the shop shows **Sell €X** next to Sword / Wine (also for the Talent Manager).
- `X = floor(0.25 × spent)`, where `spent` = tower price + price of every upgrade bought on it. B tracks
  `tower.spent` (set on place, increased on upgrade and on nothing else — a free `vibe` Sword adds 0).
- Only between waves: the button is disabled while `gameState.waveActive` is true; B also refuses.
- Selling: refund via `earn`, remove sprite + 🍷 icon + selection ring, remove from `state.towers`,
  recompute the Talent Manager buff, emit `tower-sold` (tower, refund) then `tower-selected` (null).
  CEO / Talent Manager become buyable again (shop recounts on `tower-sold`).

### 5.6 Bigger screen (owner: D)
- The game renders at its current size (768×576) but is **scaled up to fill the browser window**,
  keeping its aspect ratio and centred (Phaser `Scale.FIT` + `autoCenter: CENTER_BOTH`), pixels stay sharp
  (`pixelArt: true`, `image-rendering: pixelated`). Resizing the window rescales live.
- *Builder's call:* chosen over re-drawing everything at a higher resolution (every pixel number in
  every file would change) and over a fixed 2× zoom (1536×1152 doesn't fit a 1080p laptop or projector).
  Trade-off: scaling isn't always a whole number, so pixels can be slightly uneven, and text is upscaled
  (blocky rather than smooth — fits the pixel style).
- Optional: a ⛶ fullscreen button outside the canvas (page corner), no keyboard shortcut.

## 6. Contract additions (on top of base spec 6.2 and the overview)

**State fields (A, in `state.js`)**
| Field | Meaning |
|---|---|
| `waveActive` | true from wave start until it is cleared |
| `endless` | true after `endless-start` |
| `cheated` | true after any cheat |
| `immortal` | true after the `agi` cheat; `loseLife` never goes below 1 |
| `bestWave` | best cleared wave loaded at start (number, 0 if none) |

**Scene fields (A):** `scene.gameSpeed`, `scene.gameTime`.

**Events** (all added to `GAME_EVENTS` in `src/gameEvents.js` so restart clears them)
| Event | Emitted by | Payload | Used by |
|---|---|---|---|
| `enemy-hit` | A (`takeDamage`, only if still alive before the hit) | `(enemy, amount)` | C (number, sound) |
| `speed-toggle` | C | — | A |
| `speed-changed` | A | speed (1 \| 2) | C (button label) |
| `cheat-activated` | C | cheat id | A, B (effects) |
| `endless-start` | C | — | A |
| `endless-started` | A | — | C (hide overlay, HUD ∞) |
| `sell-request` | C | — | B (sells the selected tower) |
| `tower-sold` | B | `(tower, refund)` | C (sound, puff, shop limits) |
| `mercedes-crash` | A | `{ x, y }` (crash point at the bell) | C (shake, smoke, crash sound) |

`game-over` payload grows to `{ won, endless?, wave? }`.

`wave-cleared` must also fire for endless waves; win (`game-over {won:true}`) fires only at the end of
wave 5 in normal mode.

**Config:** cheat phrases and replies live in `src/ui/cheats.js` (C); endless numbers and cheat effect
numbers (money amount, slow, fake-bug count) in Section A; `SELL = { refundRate: 0.25 }` in Section B.

## 7. Per-owner scope

| A — World | B — People | C — Look & Sound |
|---|---|---|
| Game clock + 2×; remove `N` debug key; state fields; `enemy-hit`; health bars; endless waves, HP scaling, best wave; cheat effects `money clear hallucinate ratelimit mercedes agi`; endless game-over payload | `tower.spent`; selling (pure refund + wiring); `vibe` cheat effect; remove letter debug keys | Game-feel effects; speed button; Sell button; win/lose overlay buttons + endless text; HUD ∞ + 🤖 tag; cheat key buffer + matcher + AI toast; `car` sprite + crash shake/smoke; `sell`, `cheat`, `hit`, `crash` sounds |

Suggested order inside each plan: A — clock/2× → state fields + `enemy-hit` → health bars → cheats →
endless. B — selling → `vibe`. C — game feel → speed button → Sell button → cheat codes → endless overlays.
B's plan is small; B picks up leftover C items (e.g. sounds) when done.

## 8. Left to the builder

- Exact look of effects, AI toast, buttons; particle counts; shake strength.
- Exact AI reply texts and extra joke cheats, as long as the seven above work. No real Mercedes logo or artwork on the car (same rule as Pizza Hut).
- Endless balance numbers (keep it monotonically harder).
