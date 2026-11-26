// Wiring of the wave runner into the game: Review Focus 3 (spamming Next wave) and 5 (last wave win/lose).
import { describe, it, expect, beforeEach } from 'vitest';
import { createState } from '../../src/state.js';
import { createWaves } from '../../src/world/waves.js';
import { fakeScene, emitsOf } from '../helpers/fakeScene.js';

const killAll = (state) => state.enemies.forEach((e) => e.takeDamage(1e9));

describe('waves in the game', () => {
  let scene;
  let state;
  let waves;

  // Spawn the whole current wave (one update per spawn interval).
  const spawnAll = () => {
    for (let i = 0; i < 100; i++) waves.update(0, 800);
  };

  beforeEach(() => {
    scene = fakeScene();
    state = createState(scene);
    waves = createWaves(scene);
  });

  it('next-wave starts wave 1 and spawns its first enemy', () => {
    scene.events.emit('next-wave');
    waves.update(0, 0);
    expect(state.wave).toBe(1);
    expect(state.enemies).toHaveLength(1);
  });

  it('next-wave during a wave is ignored', () => {
    scene.events.emit('next-wave');
    waves.update(0, 0);
    scene.events.emit('next-wave');
    expect(state.wave).toBe(1);
    spawnAll();
    scene.events.emit('next-wave'); // all spawned, but enemies still alive
    expect(state.wave).toBe(1);
  });

  it('wave-cleared fires once when the last enemy of a wave is gone', () => {
    scene.events.emit('next-wave');
    spawnAll();
    killAll(state);
    state.enemies = [];
    waves.update(0, 16);
    waves.update(0, 16);
    expect(emitsOf(scene, 'wave-cleared')).toEqual([['wave-cleared', 1, { elite: false }]]);
  });

  it('losing the last life on wave 5 ends the run exactly once', () => {
    for (let w = 1; w <= 4; w++) {
      scene.events.emit('next-wave');
      spawnAll();
      killAll(state);
      state.enemies = [];
      waves.update(0, 16);
    }
    scene.events.emit('next-wave');
    spawnAll();
    state.loseLife(10);
    state.enemies = [];
    waves.update(0, 16);
    expect(emitsOf(scene, 'game-over')).toHaveLength(1);
    expect(emitsOf(scene, 'game-over')[0][1]).toMatchObject({ wave: 5 });
  });

  it('waveActive is true during a wave and false once it is cleared', () => {
    expect(state.waveActive).toBe(false);
    scene.events.emit('next-wave');
    expect(state.waveActive).toBe(true);
    spawnAll();
    killAll(state);
    state.enemies = [];
    waves.update(0, 16);
    expect(state.waveActive).toBe(false);
    expect(emitsOf(scene, 'wave-cleared')).toHaveLength(1);
  });
});
