// Phase 3 run rules (A13): fixed waves 1–4, Normal/Elite choice from wave 5, gold bonus, perk pause,
// give up, and the run summary in game-over. Review Focus 3 and 4.
import { describe, it, expect, beforeEach } from 'vitest';
import { ECONOMY, WAVES, FIXED_WAVES, GOLD, ELITE, ENEMIES } from '../../src/config.js';
import { createState } from '../../src/state.js';
import { createWaves, goldBonus } from '../../src/world/waves.js';
import { generateWave } from '../../src/world/endless.js';
import { buildSchedule } from '../../src/world/waveRunner.js';
import { spawnEnemy } from '../../src/world/enemies.js';
import { fakeScene, emitsOf } from '../helpers/fakeScene.js';

describe('run rules', () => {
  let scene;
  let state;
  let waves;

  const spawnAll = () => { for (let i = 0; i < 500; i++) waves.update(0, 800); };
  const killAll = () => { state.enemies.forEach((e) => e.alive && e.takeDamage(1e9)); state.enemies = []; };
  const clearWave = (payload) => {
    scene.events.emit('next-wave', payload);
    spawnAll();
    killAll();
    waves.update(0, 16);
  };

  beforeEach(() => {
    scene = fakeScene();
    scene.sys = { settings: { data: { mapId: 'office' } } };
    state = createState(scene);
    waves = createWaves(scene);
  });

  it('config', () => {
    expect(FIXED_WAVES).toBe(4);
    expect(GOLD).toEqual({ base: 40, perWave: 10 });
    expect(ELITE).toEqual({ hpMultiplier: 2, traitShare: 0.25, warrantsBonus: 3 });
    expect(goldBonus(5)).toBe(90);
  });

  it('every run starts with €300 and 10 lives, endless, nothing earned yet', () => {
    expect(state).toMatchObject({
      money: 300, lives: 10, endless: true, elite: false, kills: 0, warrantsEarned: 0,
      perks: [], perkPending: false, abilityReadyAt: {}, mapId: 'office',
    });
    expect(state.money).toBe(ECONOMY.startMoney);
    expect('game' in state).toBe(false);
    expect('won' in state).toBe(false);
  });

  it('waves 1–4 are the fixed list', () => {
    for (let n = 1; n <= 4; n++) {
      scene.events.emit('next-wave');
      spawnAll();
      expect(state.wave).toBe(n);
      expect(state.enemies.map((e) => e.type)).toEqual(buildSchedule(WAVES[n - 1]));
      killAll();
      waves.update(0, 16);
    }
  });

  it('wave 5 is generated (with the Deadline) and the run keeps going after it', () => {
    for (let n = 1; n <= 4; n++) clearWave();
    scene.events.emit('next-wave');
    spawnAll();
    expect(state.wave).toBe(5);
    expect(state.enemies.map((e) => e.type)).toEqual(buildSchedule(generateWave(5).groups));
    killAll();
    waves.update(0, 16);
    expect(emitsOf(scene, 'game-over')).toHaveLength(0);
    expect(state.over).toBe(false);
  });

  it('elite is ignored for waves 1–4', () => {
    clearWave();
    scene.events.emit('next-wave', { elite: true });
    spawnAll();
    expect(state.wave).toBe(2);
    expect(state.elite).toBe(false);
    expect(state.enemies[0].maxHp).toBe(ENEMIES[state.enemies[0].type].hp);
  });

  it('an elite wave from wave 5: every enemy has double HP and gameState.elite is on', () => {
    for (let n = 1; n <= 4; n++) clearWave();
    scene.events.emit('next-wave', { elite: true });
    spawnAll();
    expect(state.elite).toBe(true);
    const mult = generateWave(5).hpMultiplier * 2;
    expect(state.enemies.every((e) => e.maxHp === Math.round(ENEMIES[e.type].hp * mult))).toBe(true);
  });

  it('clearing a normal wave pays the gold bonus and reports elite false', () => {
    const before = state.money;
    clearWave();
    expect(state.money).toBe(before + WAVES[0][0].count * ENEMIES.bug.reward + goldBonus(1));
    expect(emitsOf(scene, 'wave-cleared')).toEqual([['wave-cleared', 1, { elite: false }]]);
  });

  it('clearing an elite wave pays no gold bonus and reports elite true', () => {
    for (let n = 1; n <= 4; n++) clearWave();
    const before = state.money;
    scene.events.emit('next-wave', { elite: true });
    spawnAll();
    const rewards = state.enemies.reduce((sum, e) => sum + e.def.reward, 0);
    killAll();
    waves.update(0, 16);
    expect(state.money).toBe(before + rewards);
    expect(emitsOf(scene, 'wave-cleared').at(-1)).toEqual(['wave-cleared', 5, { elite: true }]);
    expect(state.elite).toBe(false);
  });

  it('next wave is refused while a perk is being picked', () => {
    clearWave();
    state.perkPending = true;
    scene.events.emit('next-wave');
    expect(state.wave).toBe(1);
    state.perkPending = false;
    scene.events.emit('next-wave');
    expect(state.wave).toBe(2);
  });

  it('give up ends the run exactly once, with the run summary', () => {
    clearWave();
    scene.events.emit('next-wave');
    waves.update(0, 0);
    scene.events.emit('give-up');
    scene.events.emit('give-up');
    expect(emitsOf(scene, 'game-over')).toEqual([
      ['game-over', { wave: 2, mapName: scene.map.name, kills: 10, warrantsEarned: 0, cheated: false, checkpoint: null }],
    ]);
  });

  it('give up after the run is already over does nothing', () => {
    state.loseLife(99);
    scene.events.emit('give-up');
    expect(emitsOf(scene, 'game-over')).toHaveLength(1);
  });

  it('losing all lives ends the run once with the summary', () => {
    state.cheated = true;
    state.loseLife(99);
    state.endGame();
    expect(emitsOf(scene, 'game-over')).toEqual([
      ['game-over', { wave: 0, mapName: scene.map.name, kills: 0, warrantsEarned: 0, cheated: true, checkpoint: null }],
    ]);
  });

  it('a killed bug counts as a kill, a killed fake does not', () => {
    scene.events.emit('next-wave');
    waves.update(0, 0);
    state.enemies[0].takeDamage(1e9);
    expect(state.kills).toBe(1);
    spawnEnemy(scene, 'bug', { fake: true }).takeDamage(1e9);
    expect(state.kills).toBe(1);
  });
});
