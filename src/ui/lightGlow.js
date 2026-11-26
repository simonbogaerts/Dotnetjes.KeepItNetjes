// Owner: C — the light a Light support person casts (purely visual; A's light model decides what is lit).
// Layers, all additive so they brighten the dark office:
// - pool: a soft warm radial gradient, brightest at the lamp, fading to nothing at the light radius;
// - rim:  the artist's glow PNG, faint, so its pixel edge still shows where the light ends;
// - core: a small hot spot on the lamp head, over the sprite;
// - dust: a few motes drifting up through the light.
// Switching on is a fluorescent stutter, the light breathes slowly, selling stutters it off.
// On maps that aren't dark it is the same light at a lower strength (decoration only).

export const POOL_KEY = 'fx-light-pool';
const POOL_SIZE = 256;
const LINEAR = 0; // Phaser.Textures.FilterMode.LINEAR: smooth gradient even with pixelArt on
const DEPTH = { pool: 2, rim: 2, dust: 3, core: 501 }; // people stand at 500
const LAMP_HEAD = -10; // px from the person's centre to the lamp head (32 px sprite)
const RIM_ALPHA = 0.35;
const CORE_SIZE = 30;
const DUST = { everyMs: 650, size: 2, color: 0xfff3c4, ms: 1800, rise: 16, alpha: 0.7 };
const STRENGTH = { dark: 1, normal: 0.45 };
const ON = [[1, 60], [0.15, 50], [1, 70], [0.35, 40], [1, 160]]; // [level, ms] fluorescent stutter
const OFF = [[0.4, 60], [0.9, 50], [0, 220]];

// A soft warm radial gradient, made once per game.
export function ensurePoolTexture(scene) {
  if (scene.textures.exists(POOL_KEY)) return;
  const tex = scene.textures.createCanvas(POOL_KEY, POOL_SIZE, POOL_SIZE);
  const ctx = tex.getContext();
  const r = POOL_SIZE / 2;
  const g = ctx.createRadialGradient(r, r, 0, r, r, r);
  g.addColorStop(0, 'rgba(255, 244, 200, 0.95)');
  g.addColorStop(0.2, 'rgba(255, 226, 150, 0.6)');
  g.addColorStop(0.55, 'rgba(255, 205, 115, 0.25)');
  g.addColorStop(0.85, 'rgba(255, 190, 100, 0.07)');
  g.addColorStop(1, 'rgba(255, 190, 100, 0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, POOL_SIZE, POOL_SIZE);
  tex.refresh();
  tex.setFilter(LINEAR);
}

export function createLightGlows(scene) {
  const strength = scene.map?.dark ? STRENGTH.dark : STRENGTH.normal;
  const lights = new Map(); // tower -> { pool, rim, core, state, timer, stutter, breathing }
  const dying = new Set(); // sold lights still stuttering off

  // Plays a stutter on light.state.level (stops a running one; the breathing keeps going).
  function stutter(light, steps, onComplete) {
    light.stutter?.stop();
    light.stutter = scene.tweens.chain({
      targets: light.state,
      tweens: steps.map(([level, duration]) => ({ level, duration })),
      onComplete,
    });
  }

  function addDust(tower, light) {
    const radius = (tower.stats?.range ?? 0) * 0.7;
    const angle = Math.random() * Math.PI * 2;
    const d = Math.sqrt(Math.random()) * radius;
    const mote = scene.add.rectangle(tower.x + Math.cos(angle) * d, tower.y + Math.sin(angle) * d, DUST.size, DUST.size, DUST.color)
      .setBlendMode('ADD').setDepth(DEPTH.dust).setAlpha(0);
    const peak = DUST.alpha * strength * light.state.level;
    scene.tweens.add({ targets: mote, y: mote.y - DUST.rise, duration: DUST.ms, onComplete: () => mote.destroy() });
    scene.tweens.add({ targets: mote, alpha: peak, duration: DUST.ms / 2, yoyo: true });
  }

  scene.events.on('tower-placed', (tower) => {
    if (tower.key !== 'light') return;
    ensurePoolTexture(scene);
    const pool = scene.add.image(tower.x, tower.y, POOL_KEY).setBlendMode('ADD').setDepth(DEPTH.pool).setAlpha(0);
    const rim = scene.textures.exists('fx-light-glow')
      ? scene.add.image(tower.x, tower.y, 'fx-light-glow').setBlendMode('ADD').setDepth(DEPTH.rim).setAlpha(0)
      : null;
    const core = scene.add.image(tower.x, tower.y + LAMP_HEAD, POOL_KEY).setBlendMode('ADD').setDepth(DEPTH.core)
      .setDisplaySize(CORE_SIZE, CORE_SIZE).setAlpha(0);
    const state = { level: 0, breath: 1 };
    const light = { pool, rim, core, state };
    light.timer = scene.time.addEvent({ delay: DUST.everyMs, loop: true, callback: () => addDust(tower, light) });
    light.breathing = scene.tweens.add({ targets: state, breath: 0.86, duration: 1800, yoyo: true, repeat: -1, ease: 'Sine.inOut' });
    stutter(light, ON);
    lights.set(tower, light);
  });

  scene.events.on('tower-sold', (tower) => {
    const light = lights.get(tower);
    if (!light) return;
    lights.delete(tower);
    light.timer.remove();
    dying.add(light); // keep drawing it while it stutters off
    stutter(light, OFF, () => {
      light.breathing.stop();
      [light.pool, light.rim, light.core].forEach((part) => part?.destroy());
    });
  });

  // Every frame: size from the current light radius (perks can raise it), alpha from level × breath.
  function draw(light, tower) {
    const { level, breath } = light.state;
    if (tower) {
      const size = 2 * (tower.stats?.range ?? 0);
      const pulse = 0.98 + 0.02 * breath;
      light.pool.setDisplaySize(size * pulse, size * pulse);
      light.rim?.setDisplaySize(size, size);
    }
    light.pool.setAlpha(strength * level * breath);
    light.rim?.setAlpha(RIM_ALPHA * strength * level);
    light.core.setAlpha(0.9 * level * (0.85 + 0.15 * breath));
  }
  const onUpdate = () => {
    for (const [tower, light] of lights) draw(light, tower);
    for (const light of dying) {
      if (!light.pool.active) dying.delete(light);
      else draw(light, null);
    }
  };
  scene.events.on('update', onUpdate);
  scene.events.once('shutdown', () => scene.events.off('update', onUpdate));
}
