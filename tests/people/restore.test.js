// Checkpoints, Task 4: people come back on their tiles for free; ability cooldowns come back.
import { describe, it, expect, beforeEach } from 'vitest';
import { ECONOMY } from '../../src/config.js';
import { createState } from '../../src/state.js';
import { restoreTowers, restoreCooldowns } from '../../src/people/restore.js';
import { canBuy } from '../../src/people/rules.js';
import { sfxForEvent } from '../../src/soundRules.js';
import { fakeScene, emitsOf } from '../helpers/fakeScene.js';

describe('restoring people from a checkpoint', () => {
  let scene;
  let state;
  let floor; // [col, row] of three buildable cells: two side by side, one further away
  let path;

  beforeEach(() => {
    scene = fakeScene();
    state = createState(scene);
    const { map } = scene;
    floor = null;
    for (let r = 0; r < map.rows && !floor; r++) {
      for (let c = 0; c < map.cols - 1 && !floor; c++) {
        if (map.isBuildableCell(c, r) && map.isBuildableCell(c + 1, r)) floor = [[c, r], [c + 1, r]];
      }
    }
    for (let r = map.rows - 1; r >= 0 && floor.length < 3; r--) {
      for (let c = map.cols - 1; c >= 0 && floor.length < 3; c--) {
        if (map.isBuildableCell(c, r) && Math.hypot(c - floor[0][0], r - floor[0][1]) > 12) floor.push([c, r]);
      }
    }
    path = null;
    for (let r = 0; r < map.rows && !path; r++) for (let c = 0; c < map.cols && !path; c++) if (map.isRouteCell(c, r)) path = [c, r];
  });

  const saved = () => [
    { key: 'dev', col: floor[0][0], row: floor[0][1], spent: 100 },
    { key: 'tm', col: floor[1][0], row: floor[1][1], spent: 300 },
    { key: 'ceo', col: floor[2][0], row: floor[2][1], spent: 500 },
  ];

  it('places every saved person on its tile without paying', () => {
    const placed = restoreTowers(scene, saved());
    expect(placed).toHaveLength(3);
    expect(state.towers.map((t) => [t.key, t.col, t.row])).toEqual(saved().map((t) => [t.key, t.col, t.row]));
    expect(state.money).toBe(ECONOMY.startMoney);
  });

  it('keeps the money spent (for Sell), fresh stats, ready to shoot', () => {
    restoreTowers(scene, saved());
    const dev = state.towers[0];
    expect(dev.spent).toBe(100);
    expect(dev.stats.range).toBeGreaterThan(0);
    expect(dev.lastShot).toBe(0);
    expect(dev.x).toBe(floor[0][0] * 32 + 16);
  });

  it('the Talent Manager buff is recomputed (dev next to the TM is buffed, the far CEO is not)', () => {
    restoreTowers(scene, saved());
    expect(state.towers[0].buffed).toBe(true);
    expect(state.towers[2].buffed).toBe(false);
  });

  it('the CEO counts as hired again (sold out in the shop)', () => {
    restoreTowers(scene, saved());
    expect(canBuy('ceo', 99999, state.towers).reason).toBe('limit');
  });

  it('a saved person on a tile that is not buildable (or already taken) is skipped', () => {
    const list = [...saved(), { key: 'bm', col: path[0], row: path[1], spent: 200 }, { key: 'hr', col: floor[0][0], row: floor[0][1], spent: 150 }];
    expect(restoreTowers(scene, list)).toHaveLength(3);
    expect(state.towers.map((t) => t.key)).toEqual(['dev', 'tm', 'ceo']);
  });

  it('emits tower-placed per person, marked as restored, so no place sound plays', () => {
    restoreTowers(scene, saved());
    const placedEvents = emitsOf(scene, 'tower-placed');
    expect(placedEvents).toHaveLength(3);
    expect(placedEvents.every(([, , info]) => info?.restored === true)).toBe(true);
    expect(sfxForEvent('tower-placed', placedEvents[0][1], { restored: true })).toBeNull();
    expect(sfxForEvent('tower-placed', placedEvents[0][1])).toBe('place');
  });

  it('cooldowns continue from game time now', () => {
    scene.gameTime = 500;
    restoreCooldowns(scene, { sword: 3000, coffee: 100 });
    expect(state.abilityReadyAt).toEqual({ sword: 3500, coffee: 600 });
  });

  it('no cooldowns saved: all abilities ready', () => {
    restoreCooldowns(scene, {});
    expect(state.abilityReadyAt).toEqual({});
  });
});
