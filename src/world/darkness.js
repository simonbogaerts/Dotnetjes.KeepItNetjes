// Owner: A — office darkness (map gimmick): which lamps are on and whether a spot is lit.
// Lamps flicker on GAME time (follows 2x speed, frozen while the game is paused), because the light
// decides what towers and abilities can hit. Enemies read isLit() every frame (enemy.lit).
import { DARKNESS } from '../config.js';

// Pure: is (x, y) within `radius` px of a lamp that is on? (edge included)
export function isLitAt(lights, x, y, radius) {
  return lights.some((l) => l.on && Math.hypot(l.x - x, l.y - y) <= radius);
}

// Pure: game ms until a lamp's next flicker.
export function nextFlickerIn(rng = Math.random) {
  const { minMs, maxMs } = DARKNESS.flicker;
  return minMs + rng() * (maxMs - minMs);
}

// scene.lighting: { lights: [{ x, y, on }], isLit(x, y), update(deltaMs) }.
// Non-dark maps: no lamps and everything is always lit.
export function createLighting(scene, rng = Math.random) {
  if (!scene.map.dark) {
    return { lights: [], isLit: () => true, update() {} };
  }
  const lights = (scene.map.lights ?? []).map(({ x, y }) => ({ x, y, on: true }));
  const timers = lights.map(() => nextFlickerIn(rng)); // game ms until the lamp changes

  function update(delta) {
    if (!(delta > 0)) return;
    lights.forEach((light, i) => {
      timers[i] -= delta;
      if (timers[i] > 0) return;
      light.on = !light.on;
      // Off: a short flicker. On again: wait a fresh countdown.
      timers[i] = light.on ? nextFlickerIn(rng) : DARKNESS.flicker.offMs;
      scene.events.emit('light-changed', i, light.on);
    });
  }

  // Light people (support): each lights its own range and never flickers. Read live, so placing or
  // selling one counts at once.
  const byLightPeople = (x, y) => (scene.gameState?.towers ?? []).some(
    (t) => t.key === 'light' && Math.hypot(t.x - x, t.y - y) <= (t.stats?.range ?? 0),
  );

  return {
    lights,
    isLit: (x, y) => isLitAt(lights, x, y, DARKNESS.radius) || byLightPeople(x, y),
    update,
  };
}
