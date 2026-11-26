// Owner: C — the look of the office darkness (map gimmick). Purely visual: A's light model decides
// enemy.lit, B's combat only hits lit enemies. Here:
// - into the light: the monster fades in with a small "materialise" pop;
// - into the dark: it fades out and shrinks a little;
// - in the dark: only two very faint eyes drift along, blinking now and then.
// Only active on maps with `dark: true`.

import { DARKNESS } from '../config.js';
import { POOL_KEY, ensurePoolTexture } from './lightGlow.js';

// The shade: the whole map a bit darker, with soft holes where light falls (lamps that are on, Light
// people). Redrawn every frame, so a flickering lamp really goes dark. Above the map and the lamp glow,
// below the Light's own glow, people and monsters.
const SHADE = { alpha: 0.5, depth: 1.5, color: 0x000000 };

function createShade(scene) {
  ensurePoolTexture(scene);
  const { width, height } = scene.map;
  const shade = scene.add.renderTexture(0, 0, width, height).setOrigin(0).setDepth(SHADE.depth);
  const brush = scene.make.image({ key: POOL_KEY, add: false }).setOrigin(0.5);
  const hole = (x, y, radius) => {
    // The gradient fades out at its edge; a bit larger than the radius so the lit area itself stays clear.
    brush.setDisplaySize(radius * 2.4, radius * 2.4);
    shade.erase(brush, x, y);
  };
  return () => {
    shade.clear();
    shade.fill(SHADE.color, SHADE.alpha);
    for (const lamp of scene.lighting?.lights ?? []) if (lamp.on) hole(lamp.x, lamp.y, DARKNESS.radius);
    for (const t of scene.gameState?.towers ?? []) if (t.key === 'light') hole(t.x, t.y, t.stats?.range ?? 0);
  };
}

const FADE_IN_MS = 250;
const FADE_OUT_MS = 300;
const POP_FROM = 0.85; // scale at the start of the fade-in, relative to the sprite's own scale
const SINK_TO = 0.9; // scale at the end of the fade-out
const EYES = { color: 0xd8ffb0, alpha: 0.18, size: 2, gap: 5, depth: 651 };
const BLINK = { minMs: 2000, maxMs: 4000, ms: 60 };

export function createDarknessLook(scene) {
  if (!scene.map?.dark) return;
  const drawShade = createShade(scene);
  const looks = new Map(); // enemy -> { base, eyes, nextBlink }

  // The parts of an enemy that fade together: sprite, elite outline, health bar.
  const parts = (enemy) => [enemy.sprite, enemy.outline, enemy.healthBar?.bg, enemy.healthBar?.fill].filter(Boolean);

  function makeEyes(enemy) {
    const make = () => scene.add.rectangle(0, 0, EYES.size, EYES.size, EYES.color, 1).setDepth(EYES.depth).setAlpha(0);
    return [make(), make()];
  }

  function lookFor(enemy) {
    let look = looks.get(enemy);
    if (!look) {
      look = {
        base: enemy.sprite.scaleX ?? 1,
        eyes: makeEyes(enemy),
        nextBlink: scene.time.now + BLINK.minMs + Math.random() * (BLINK.maxMs - BLINK.minMs),
        seen: false,
      };
      looks.set(enemy, look);
    }
    return look;
  }

  function forget(enemy) {
    const look = looks.get(enemy);
    if (!look) return;
    look.eyes.forEach((eye) => { scene.tweens.killTweensOf(eye); eye.destroy(); });
    looks.delete(enemy);
  }

  scene.events.on('enemy-lit', (enemy, lit) => {
    if (!enemy.sprite?.active) return; // already removed
    const look = lookFor(enemy);
    const targets = parts(enemy);
    targets.forEach((t) => scene.tweens.killTweensOf(t));

    // First time we see this enemy (spawn): set the state at once, no animation.
    if (!look.seen) {
      look.seen = true;
      targets.forEach((t) => t.setAlpha(lit ? 1 : 0));
      return;
    }

    if (lit) {
      targets.forEach((t) => scene.tweens.add({ targets: t, alpha: 1, duration: FADE_IN_MS }));
      if (enemy.sprite.setScale) {
        enemy.sprite.setScale(look.base * POP_FROM);
        scene.tweens.add({ targets: enemy.sprite, scale: look.base, duration: FADE_IN_MS, ease: 'Back.out' });
      }
    } else {
      targets.forEach((t) => scene.tweens.add({ targets: t, alpha: 0, duration: FADE_OUT_MS }));
      if (enemy.sprite.setScale) {
        scene.tweens.add({
          targets: enemy.sprite,
          scale: look.base * SINK_TO,
          duration: FADE_OUT_MS,
          onComplete: () => enemy.sprite.active && enemy.sprite.setScale(look.base), // invisible now; reset for the next pop
        });
      }
    }
  });

  // A health bar appears on the first hit; that hit can only happen in the light, so it starts visible.
  // The enrage swap resets the sprite's scale: remember the new one.
  scene.events.on('boss-enraged', (enemy) => {
    const look = looks.get(enemy);
    if (look) look.base = enemy.sprite.scaleX;
  });

  scene.events.on('enemy-killed', forget);
  scene.events.on('enemy-leaked', forget);

  // Eyes follow their monster every frame; visible only while it is alive and in the dark.
  const onUpdate = () => {
    drawShade();
    const now = scene.time.now;
    for (const [enemy, look] of looks) {
      if (!enemy.alive) {
        forget(enemy); // removed by a cheat, a fake that vanished, …
        continue;
      }
      const [left, right] = look.eyes;
      const y = enemy.y - enemy.def.radius * 0.25;
      left.setPosition(enemy.x - EYES.gap / 2, y);
      right.setPosition(enemy.x + EYES.gap / 2, y);
      const dark = !enemy.lit;
      if (!dark) {
        look.eyes.forEach((eye) => { scene.tweens.killTweensOf(eye); eye.setAlpha(0); });
        continue;
      }
      if (left.alpha === 0 && !scene.tweens.isTweening(left)) look.eyes.forEach((eye) => eye.setAlpha(EYES.alpha));
      if (now >= look.nextBlink) {
        look.nextBlink = now + BLINK.minMs + Math.random() * (BLINK.maxMs - BLINK.minMs);
        scene.tweens.add({ targets: look.eyes, alpha: 0, duration: BLINK.ms, yoyo: true });
      }
    }
  };
  scene.events.on('update', onUpdate);
  scene.events.once('shutdown', () => scene.events.off('update', onUpdate));
}
