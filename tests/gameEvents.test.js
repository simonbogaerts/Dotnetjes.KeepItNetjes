import { describe, it, expect } from 'vitest';
import { GAME_EVENTS, clearGameListeners } from '../src/gameEvents.js';
import { fakeScene } from './helpers/fakeScene.js';

describe('game events cleanup', () => {
  it('covers every event from the contract', () => {
    expect([...GAME_EVENTS].sort()).toEqual([
      'ability-select', 'ability-used', 'boss-enraged', 'cheat-activated', 'checkpoint-refused', 'checkpoint-saved',
      'checkpoint-set', 'endless-start', 'endless-started', 'enemy-hit', 'enemy-killed', 'enemy-leaked', 'enemy-lit',
      'game-over', 'give-up', 'light-changed', 'lives-changed', 'mercedes-crash', 'money-changed',
      'next-wave', 'perk-offer', 'perk-pick', 'perks-changed', 'sell-request', 'shop-select', 'speed-changed',
      'speed-toggle', 'tower-placed', 'tower-selected', 'tower-shot', 'tower-sold', 'tower-upgraded', 'upgrade-buy',
      'warrants-earned', 'wave-changed', 'wave-cleared',
    ]);
  });

  it('removes every game listener so a restarted scene starts clean', () => {
    const scene = fakeScene();
    const calls = [];
    GAME_EVENTS.forEach((e) => scene.events.on(e, () => calls.push(e)));
    clearGameListeners(scene.events);
    GAME_EVENTS.forEach((e) => scene.events.emit(e));
    expect(calls).toEqual([]);
  });

  it("leaves Phaser's own scene events alone", () => {
    const scene = fakeScene();
    let shutdownCalls = 0;
    scene.events.on('shutdown', () => shutdownCalls++);
    clearGameListeners(scene.events);
    scene.events.emit('shutdown');
    expect(shutdownCalls).toBe(1);
  });
});
