// Office darkness (gimmicks plan, Task 1): the light model. Written test-first.
import { describe, it, expect } from 'vitest';
import { isLitAt, nextFlickerIn, createLighting } from '../../src/world/darkness.js';
import { DARKNESS, TOWERS } from '../../src/config.js';
import { MAPS } from '../../src/world/maps/index.js';
import { loadMap } from '../../src/world/mapLoader.js';
import { fakeScene, emitsOf } from '../helpers/fakeScene.js';

const lamp = (x, y, on = true) => ({ x, y, on });

// A dark map with one lamp at (100, 100).
const darkScene = (lights = [{ x: 100, y: 100 }]) => {
  const scene = fakeScene();
  scene.map = { ...scene.map, dark: true, lights };
  return scene;
};

describe('DARKNESS config', () => {
  it('has a light radius and flicker timings', () => {
    expect(DARKNESS.radius).toBe(88);
    expect(DARKNESS.flicker).toEqual({ minMs: 2500, maxMs: 6500, offMs: 200 });
  });
});

describe('isLitAt', () => {
  it('inside the radius is lit (edge included), outside is dark', () => {
    expect(isLitAt([lamp(100, 100)], 100 + 88, 100, 88)).toBe(true);
    expect(isLitAt([lamp(100, 100)], 100 + 89, 100, 88)).toBe(false);
  });

  it('a lamp that is off lights nothing', () => {
    expect(isLitAt([lamp(100, 100, false)], 100, 100, 88)).toBe(false);
  });

  it('any lamp that is on is enough', () => {
    expect(isLitAt([lamp(0, 0, false), lamp(300, 0)], 290, 0, 88)).toBe(true);
  });

  it('no lamps: dark', () => {
    expect(isLitAt([], 0, 0, 88)).toBe(false);
  });
});

describe('nextFlickerIn', () => {
  it('stays between minMs and maxMs', () => {
    expect(nextFlickerIn(() => 0)).toBe(DARKNESS.flicker.minMs);
    expect(nextFlickerIn(() => 0.999999)).toBeLessThanOrEqual(DARKNESS.flicker.maxMs);
    expect(nextFlickerIn(() => 0.5)).toBe((DARKNESS.flicker.minMs + DARKNESS.flicker.maxMs) / 2);
  });
});

describe('maps', () => {
  it('only the office is dark', () => {
    expect(loadMap(MAPS.office).dark).toBe(true);
    expect(loadMap(MAPS.pizzeria).dark).toBe(false);
    expect(loadMap(MAPS.garage).dark).toBe(false);
  });
});

describe('createLighting', () => {
  it('non-dark map: always lit, no lamps', () => {
    const lighting = createLighting(fakeScene());
    expect(lighting.lights).toEqual([]);
    expect(lighting.isLit(5000, 5000)).toBe(true);
  });

  it('dark map: lit near a lamp, dark elsewhere', () => {
    const lighting = createLighting(darkScene(), () => 0.5);
    expect(lighting.lights).toEqual([{ x: 100, y: 100, on: true }]);
    expect(lighting.isLit(110, 100)).toBe(true);
    expect(lighting.isLit(400, 400)).toBe(false);
  });

  it('a flicker turns the lamp off for offMs of game time, then on again', () => {
    const scene = darkScene();
    const lighting = createLighting(scene, () => 0); // first flicker after minMs
    lighting.update(DARKNESS.flicker.minMs - 1);
    expect(lighting.isLit(100, 100)).toBe(true);

    lighting.update(1);
    expect(lighting.isLit(100, 100)).toBe(false);
    expect(emitsOf(scene, 'light-changed')).toEqual([['light-changed', 0, false]]);

    lighting.update(DARKNESS.flicker.offMs);
    expect(lighting.isLit(100, 100)).toBe(true);
    expect(emitsOf(scene, 'light-changed')).toEqual([['light-changed', 0, false], ['light-changed', 0, true]]);
  });

  it('after a flicker the lamp waits a fresh countdown before the next one', () => {
    const scene = darkScene();
    const lighting = createLighting(scene, () => 0);
    lighting.update(DARKNESS.flicker.minMs);
    lighting.update(DARKNESS.flicker.offMs);
    lighting.update(DARKNESS.flicker.minMs - 1);
    expect(emitsOf(scene, 'light-changed')).toHaveLength(2);
    lighting.update(1);
    expect(emitsOf(scene, 'light-changed')).toHaveLength(3);
  });

  it('no game time passing (frozen game, perk pick): no flicker', () => {
    const scene = darkScene();
    const lighting = createLighting(scene, () => 0);
    for (let i = 0; i < 100; i++) lighting.update(0);
    expect(emitsOf(scene, 'light-changed')).toHaveLength(0);
  });

  it('every lamp flickers on its own rhythm', () => {
    const scene = darkScene([{ x: 0, y: 0 }, { x: 500, y: 0 }]);
    const rolls = [0, 1]; // lamp 0 after minMs, lamp 1 after maxMs
    const lighting = createLighting(scene, () => rolls.shift() ?? 0.5);
    lighting.update(DARKNESS.flicker.minMs);
    expect(lighting.lights.map((l) => l.on)).toEqual([false, true]);
  });
});

// The Light support person: a lamp you place yourself. On the dark office it lights everything within
// its range (tower.stats.range) and never flickers.
describe('Light people light up the dark', () => {
  const lightPerson = (x, y, range = 80) => ({ key: 'light', x, y, def: { support: true }, stats: { range } });
  const shooter = (x, y) => ({ key: 'dev', x, y, def: {}, stats: { range: 110 } });

  const darkSceneWith = (towers) => {
    const scene = fakeScene();
    scene.map = { ...scene.map, dark: true, lights: [] };
    scene.gameState = { towers };
    return scene;
  };

  it('the Light has an 80 px light radius', () => {
    expect(TOWERS.light.range).toBe(80);
  });

  it('lit within its range (edge included), dark outside', () => {
    const lighting = createLighting(darkSceneWith([lightPerson(500, 500)]));
    expect(lighting.isLit(580, 500)).toBe(true);
    expect(lighting.isLit(581, 500)).toBe(false);
  });

  it('other people give no light', () => {
    const lighting = createLighting(darkSceneWith([shooter(500, 500)]));
    expect(lighting.isLit(500, 500)).toBe(false);
  });

  it('a Light placed later counts at once; sold (removed) it is dark again', () => {
    const scene = darkSceneWith([]);
    const lighting = createLighting(scene);
    expect(lighting.isLit(500, 500)).toBe(false);
    scene.gameState.towers.push(lightPerson(500, 500));
    expect(lighting.isLit(500, 500)).toBe(true);
    scene.gameState.towers.length = 0;
    expect(lighting.isLit(500, 500)).toBe(false);
  });

  it('a Light never flickers: lamp flickers do not darken it', () => {
    const scene = darkSceneWith([lightPerson(100, 100)]);
    scene.map.lights = [{ x: 100, y: 100 }];
    const lighting = createLighting(scene, () => 0);
    lighting.update(DARKNESS.flicker.minMs); // the lamp is off now
    expect(lighting.lights[0].on).toBe(false);
    expect(lighting.isLit(100, 100)).toBe(true);
  });

  it('a perk or level that raises range makes the light bigger (uses tower.stats.range)', () => {
    const lighting = createLighting(darkSceneWith([lightPerson(500, 500, 104)]));
    expect(lighting.isLit(600, 500)).toBe(true);
  });
});
