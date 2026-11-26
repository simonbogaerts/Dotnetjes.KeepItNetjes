# KeepItNetjes — by the DotNetjes

NexiosIT hackathon tower defense game. Phaser 3 + howler.js, pixel art.
Design: [docs/superpowers/specs/2026-11-25-pizzeria-tower-defense-design.md](docs/superpowers/specs/2026-11-25-pizzeria-tower-defense-design.md)

## Run

```bash
npm install
npm run dev
```

Click to start. Press **N** to spawn a test bug, until the real waves and the "Next wave" button exist.

## Who owns what

| Person | Files | Builds |
|---|---|---|
| **A: World** | `src/scenes/GameScene.js`, `src/state.js`, `src/world/*` | waves, win/lose, map art |
| **B: People** | `src/people/*` | placement, targeting, shooting, Talent Manager wine buff, Sword/Wine upgrades |
| **C: Look & Sound** | `src/ui/*`, `src/sound.js`, `src/assets.js`, `public/assets/**` | HUD, shop, overlays, sprites, sound effects |

`src/config.js` is shared: **edit only your own section.** Modules talk to each other only through
`scene.gameState` and `scene.events` (see section 6.2 of the design for the event list).

Merge rule: small commits, pull before push, push at least every ~15 minutes.
