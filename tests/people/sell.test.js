import { describe, it, expect } from 'vitest';
import { canSell, setupSelling } from '../../src/people/sell.js';
import { createState } from '../../src/state.js';
import { TOWERS } from '../../src/config.js';
import { fakeScene, emitsOf } from '../helpers/fakeScene.js';

describe('canSell', () => {
  const dev = { key: 'dev', spent: 100 };

  it('nothing selected', () => {
    expect(canSell(null, { waveActive: false })).toEqual({ ok: false, reason: 'none' });
  });

  it('refused during a wave', () => {
    expect(canSell(dev, { waveActive: true })).toEqual({ ok: false, reason: 'wave' });
  });

  it('allowed between waves', () => {
    expect(canSell(dev, { waveActive: false })).toEqual({ ok: true, reason: null });
  });
});

describe('setupSelling', () => {
  function setup() {
    const scene = fakeScene();
    createState(scene);
    // Stand-in for setupPlacement's return value: records calls, select() emits like the real one.
    const placement = {
      removed: [],
      removeTower(t) {
        placement.removed.push(t);
        scene.gameState.towers = scene.gameState.towers.filter((x) => x !== t);
      },
      select(t) { scene.events.emit('tower-selected', t); },
    };
    setupSelling(scene, placement);
    // Phase 3: no per-person upgrades, so what was spent is just the price.
    const dev = { key: 'dev', def: TOWERS.dev, spent: TOWERS.dev.price };
    scene.gameState.towers.push(dev);
    scene.events.emit('tower-selected', dev);
    return { scene, placement, dev, start: scene.gameState.money };
  }

  it('sells the selected person for 25 % of its price (floor(0.25 × 100))', () => {
    const { scene, placement, dev, start } = setup();
    scene.events.emit('sell-request');
    expect(scene.gameState.money).toBe(start + 25);
    expect(placement.removed).toEqual([dev]);
    const order = scene.events.emitted.map(([e]) => e).filter((e) => e === 'tower-sold' || e === 'tower-selected');
    expect(order.slice(-2)).toEqual(['tower-sold', 'tower-selected']);
    expect(emitsOf(scene, 'tower-sold')).toEqual([['tower-sold', dev, 25]]);
    expect(emitsOf(scene, 'tower-selected').at(-1)).toEqual(['tower-selected', null]);
  });

  it('sell twice pays once', () => {
    const { scene, placement, start } = setup();
    scene.events.emit('sell-request');
    scene.events.emit('sell-request');
    expect(scene.gameState.money).toBe(start + 25);
    expect(placement.removed).toHaveLength(1);
    expect(emitsOf(scene, 'tower-sold')).toHaveLength(1);
  });

  it('refused during a wave', () => {
    const { scene, placement, start } = setup();
    scene.gameState.waveActive = true;
    scene.events.emit('sell-request');
    expect(scene.gameState.money).toBe(start);
    expect(placement.removed).toEqual([]);
    expect(emitsOf(scene, 'tower-sold')).toEqual([]);
  });

  it('nothing selected does nothing', () => {
    const { scene, placement, start } = setup();
    scene.events.emit('tower-selected', null);
    scene.events.emit('sell-request');
    expect(scene.gameState.money).toBe(start);
    expect(placement.removed).toEqual([]);
  });
});
