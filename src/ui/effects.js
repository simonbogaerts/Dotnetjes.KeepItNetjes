// Owner: C — shot visuals (each person throws their own projectile) and game-feel effects:
// damage numbers, death bursts, leak shake + flash, shooter recoil, place/sell puffs.
// Purely cosmetic: game logic has already happened when these events fire.
import { makeSprite } from '../assets.js';
import { ABILITIES } from '../config.js';
import { playSfx } from '../sound.js';
import { createThrottle } from './throttle.js';
import { createDarknessLook } from './darknessLook.js';
import { createLightGlows } from './lightGlow.js';

const DEPTH = 800;
const TEXT_DEPTH = 1100; // above projectiles, below overlays

// Death-burst colours matching the monster sprites (config colours are old placeholders).
const BURST_COLORS = {
  bug: [0xc8d8ff, 0x8fa8e8], // 404 Ghost: pale blue
  ticket: [0xf2f2f2, 0xd03030], // Bug Report: white paper, red
  legacy: [0x7ccc3c, 0x4f9a22], // Memory Leak: green slime
  deadline: [0x8a3cf0, 0xff3b5c, 0x2b6cff], // Kernel Panic boss: purple, red, blue
};
const DUST = [0xb08a64, 0x8b6a4a];
const COINS = [0xffd700, 0xffb300];

// Per person: projectile sprite, size, flight time, and whether it spins or points at the target.
const PROJECTILES = {
  dev: { key: 'proj-dev', size: 20, ms: 120, aim: true }, // paper plane
  hr: { key: 'proj-hr', size: 20, ms: 160, spin: true }, // calendar invite
  bm: { key: 'proj-bm', size: 22, ms: 200, spin: true }, // contract
  ceo: { key: 'proj-ceo', size: 24, ms: 160 }, // golden award
};

function fadeOut(scene, obj, ms, extra = {}) {
  scene.tweens.add({ targets: obj, alpha: 0, duration: ms, ...extra, onComplete: () => obj.destroy() });
}

// Small effect where the projectile lands.
function impact(scene, tower, target, at) {
  if (tower.key === 'bm') {
    const ring = makeSprite(scene, 'fx-ring', at.x, at.y, tower.def.color, 16).setDepth(DEPTH);
    fadeOut(scene, ring, 250, { displayWidth: 48, displayHeight: 48 });
  }
  if (tower.key === 'hr' && target.alive) {
    const stun = makeSprite(scene, 'fx-stun', at.x, at.y - 14, 0xffff66, 16).setDepth(DEPTH + 1);
    fadeOut(scene, stun, 400, { y: at.y - 22 });
  }
  if (tower.key === 'ceo' && !target.alive) {
    const fired = scene.add.image(at.x, at.y - 10, 'fx-fired').setDepth(DEPTH + 2).setScale(0.45);
    if (!scene.textures.exists('fx-fired')) fired.setVisible(false);
    fadeOut(scene, fired, 700, { y: at.y - 30, delay: 200 });
  }
}

// `count` small circles flying out from (x, y) and fading.
function puff(scene, x, y, colors, { count = 6, dist = 16, size = 3, ms = 300, up = 0 } = {}) {
  for (let i = 0; i < count; i++) {
    const angle = (i / count) * Math.PI * 2 + Math.random() * 0.6;
    const r = dist * (0.6 + Math.random() * 0.6);
    const dot = scene.add.circle(x, y, size, colors[i % colors.length]).setDepth(DEPTH + 5);
    fadeOut(scene, dot, ms, { x: x + Math.cos(angle) * r, y: y + Math.sin(angle) * r - up, scale: 0.4 });
  }
}

// Text that rises ~20 px and fades.
function floatText(scene, x, y, text, color, ms = 600) {
  const label = scene.add
    .text(x, y, text, { fontFamily: 'monospace', fontSize: '12px', color, stroke: '#000000', strokeThickness: 3 })
    .setOrigin(0.5)
    .setDepth(TEXT_DEPTH);
  fadeOut(scene, label, ms, { y: y - 20 });
}

// Quick scale bounce on the shooter; skipped while a bounce is still running so scales never drift.
function recoil(scene, tower) {
  const s = tower.sprite;
  if (!s?.active || scene.tweens.isTweening(s)) return;
  scene.tweens.add({ targets: s, scaleX: s.scaleX * 1.15, scaleY: s.scaleY * 1.15, duration: 60, yoyo: true });
}

function gameFeel(scene) {
  const hitSound = createThrottle(80);
  const numbers = createThrottle(30); // HR on a crowd: not a wall of numbers

  scene.events.on('enemy-hit', (enemy, amount) => {
    const now = scene.time.now;
    if (hitSound(now)) playSfx('hit');
    if (amount > 0 && numbers(now)) floatText(scene, enemy.x, enemy.y - 12, `${Math.round(amount)}`, '#ffffff');
  });

  scene.events.on('enemy-killed', (enemy) => {
    puff(scene, enemy.x, enemy.y, BURST_COLORS[enemy.type] ?? [enemy.def?.color ?? 0xffffff], { dist: 18 });
  });

  scene.events.on('enemy-leaked', () => {
    scene.cameras.main.shake(150, 0.01);
    // World object over the whole map (the camera zooms the map to fit the view).
    const flash = scene.add.rectangle(0, 0, scene.map.width, scene.map.height, 0xff0000, 0.25).setOrigin(0).setDepth(1900);
    fadeOut(scene, flash, 200);
  });

  // Boss enrage: a hard shake, a red shock ring and an "ENRAGED!" shout at the boss.
  scene.events.on('boss-enraged', (boss) => {
    scene.cameras.main.shake(300, 0.015);
    const ring = scene.add.circle(boss.x, boss.y, boss.def.radius, 0xff2a2a, 0.35).setStrokeStyle(3, 0xff5555).setDepth(DEPTH + 6);
    scene.tweens.add({ targets: ring, scale: 2.4, alpha: 0, duration: 450, ease: 'Quad.out', onComplete: () => ring.destroy() });
    floatText(scene, boss.x, boss.y - boss.def.radius - 6, 'ENRAGED!', '#ff4444', 1100);
    playSfx('die-deadline');
  });

  scene.events.on('tower-shot', (tower) => recoil(scene, tower));

  scene.events.on('tower-placed', (tower, info) => {
    if (info?.restored) return; // restored from a checkpoint: no dust puff for every person at once
    puff(scene, tower.x, tower.y + 12, DUST, { count: 7, dist: 14, size: 3, ms: 350 });
  });

  scene.events.on('tower-sold', (tower, refund) => {
    puff(scene, tower.x, tower.y, COINS, { count: 8, dist: 16, size: 3, ms: 450, up: 8 });
    floatText(scene, tower.x, tower.y - 14, `+€${refund}`, '#ffd700', 800);
  });
}

// Phase 3 abilities (B fires them; C11 shows them) at the clicked world spot: a ring of the
// ability's radius that flashes and fades. World objects: they scroll with the map.
const ABILITY_LOOK = {
  sword: { color: 0xffffff, edge: 0xff4444, ms: 260 }, // slash flash
  wine: { color: 0x8b1a4a, edge: 0xb36bff, ms: 600 }, // puddle splash
  coffee: { color: 0xbfe8ff, edge: 0x7fd0ff, ms: 700 }, // frost ring
};

function abilityRing(scene, id, x, y) {
  const look = ABILITY_LOOK[id];
  const radius = ABILITIES[id]?.radius;
  if (!look || !radius) return;
  const ring = scene.add.circle(x, y, radius, look.color, 0.35).setStrokeStyle(3, look.edge).setDepth(DEPTH + 6).setScale(0.3);
  scene.tweens.add({ targets: ring, scale: 1, duration: look.ms * 0.4, ease: 'Quad.out' });
  scene.tweens.add({ targets: ring, alpha: 0, delay: look.ms * 0.4, duration: look.ms * 0.6, onComplete: () => ring.destroy() });
}

// Painted-map lights: office ceiling lights flicker now and then, the garage lift lamp blinks.
// Additive glow just above the map, below people and monsters.
// On a dark map the glow follows A's light model ('light-changed'), so what you see is exactly what
// towers can hit; elsewhere the flicker is only decoration.
const GLOW_ON = 0.8;
const GLOW_OFF = 0.12;

function mapLights(scene) {
  const { lights = [], blinkers = [], dark = false } = scene.map;
  const glows = [];
  lights.forEach((l, i) => {
    if (!scene.textures.exists(l.image)) return;
    glows[i] = scene.add.image(l.x, l.y, l.image).setScale(0.5).setBlendMode('ADD').setAlpha(GLOW_ON).setDepth(1);
  });
  if (dark) {
    scene.events.on('light-changed', (i, on) => {
      if (!glows[i]) return;
      scene.tweens.killTweensOf(glows[i]);
      scene.tweens.add({ targets: glows[i], alpha: on ? GLOW_ON : GLOW_OFF, duration: 40 });
    });
  }
  for (const [i, l] of lights.entries()) {
    const glow = glows[i];
    if (dark || !glow || !l.flicker) continue;
    // A short stutter (dim, bright, dim) every few seconds, each light on its own rhythm.
    scene.time.addEvent({
      delay: 2500 + Math.random() * 4000,
      loop: true,
      callback: () => scene.tweens.add({ targets: glow, alpha: 0.25, duration: 60, yoyo: true, repeat: 1 + Math.floor(Math.random() * 2) }),
    });
  }
  for (const b of blinkers) {
    if (!scene.textures.exists(b.image)) continue;
    const lamp = scene.add.image(b.x, b.y, b.image).setScale(0.5).setBlendMode('ADD').setDepth(1);
    scene.tweens.add({ targets: lamp, alpha: 0.15, duration: 500, yoyo: true, repeat: -1, hold: 300, repeatDelay: 300 });
  }
}

export function createEffects(scene) {
  mapLights(scene);
  createLightGlows(scene); // the Light support person's light (lightGlow.js)
  createDarknessLook(scene); // office: fades, faint eyes in the dark
  scene.events.on('ability-used', (id, x, y) => abilityRing(scene, id, x, y));
  gameFeel(scene);

  scene.events.on('tower-shot', (tower, target) => {
    const p = PROJECTILES[tower.key];
    if (!p || !target) return;
    // Remember where the target was: a killed enemy is already gone.
    const at = { x: target.x, y: target.y };

    if (tower.def.mode === 'area') {
      const pulse = scene.add.circle(tower.x, tower.y, 8).setStrokeStyle(2, tower.def.color).setDepth(DEPTH);
      // The person's effective range (B's tower.stats: levels and perks), not the base range.
      fadeOut(scene, pulse, 200, { radius: tower.stats?.range ?? tower.def.range });
    }

    const shot = makeSprite(scene, p.key, tower.x, tower.y, tower.def.color, p.size).setDepth(DEPTH + 1);
    if (p.aim) shot.setRotation(Math.atan2(at.y - tower.y, at.x - tower.x));
    scene.tweens.add({
      targets: shot,
      x: at.x,
      y: at.y,
      angle: p.spin ? shot.angle + 360 : shot.angle,
      duration: p.ms,
      onComplete: () => {
        shot.destroy();
        impact(scene, tower, target, at);
      },
    });
  });
}
