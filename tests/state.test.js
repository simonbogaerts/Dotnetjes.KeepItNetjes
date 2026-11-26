import { describe, it, expect, beforeEach } from 'vitest';
import { createState } from '../src/state.js';
import { ECONOMY, TOWERS } from '../src/config.js';
import { fakeScene, emitsOf } from './helpers/fakeScene.js';

describe('game state', () => {
  let scene;
  let state;

  beforeEach(() => {
    scene = fakeScene();
    state = createState(scene);
  });

  it('trySpend returns false and keeps money when too expensive', () => {
    const start = ECONOMY.startMoney;
    expect(state.money).toBe(start);
    expect(state.trySpend(start + 1)).toBe(false);
    expect(state.money).toBe(start);
    expect(emitsOf(scene, 'money-changed')).toHaveLength(0);
  });

  it('trySpend deducts and emits', () => {
    expect(state.trySpend(100)).toBe(true);
    expect(state.money).toBe(ECONOMY.startMoney - 100);
    expect(emitsOf(scene, 'money-changed')).toEqual([['money-changed', ECONOMY.startMoney - 100]]);
  });

  it('loseLife clamps at 0 and ends the game once', () => {
    state.loseLife(7);
    state.loseLife(7);
    state.loseLife(1);
    expect(state.lives).toBe(0);
    expect(emitsOf(scene, 'game-over')).toHaveLength(1);
    expect(emitsOf(scene, 'game-over')[0][1]).toMatchObject({ wave: 0, cheated: false });
  });

  it('endGame() after a loss is ignored', () => {
    state.loseLife(10);
    const before = scene.events.emitted.length;
    state.endGame();
    expect(scene.events.emitted.length).toBe(before);
  });
});

describe('round 2 state', () => {
  let scene;
  let state;

  beforeEach(() => {
    scene = fakeScene();
    state = createState(scene);
  });

  it('starts with the round-2 flags off (and endless on: phase 3)', () => {
    expect(state).toMatchObject({ waveActive: false, endless: true, cheated: false, immortal: false, bestWave: 0 });
  });

  it('immortal: lives never drop below 1 and the game does not end', () => {
    state.immortal = true;
    state.loseLife(10);
    expect(state.lives).toBe(1);
    expect(emitsOf(scene, 'game-over')).toHaveLength(0);
  });

  it('setMoney sets any amount, also negative, and emits', () => {
    state.setMoney(-500);
    expect(state.money).toBe(-500);
    expect(emitsOf(scene, 'money-changed')).toEqual([['money-changed', -500]]);
  });


});
