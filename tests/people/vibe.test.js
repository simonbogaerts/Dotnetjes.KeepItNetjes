import { describe, it, expect } from 'vitest';
import { TOWERS } from '../../src/config.js';
import { setupVibe } from '../../src/people/vibe.js';
import { effectiveStats, refreshTowerStats } from '../../src/people/stats.js';
import { createState } from '../../src/state.js';
import { fakeScene } from '../helpers/fakeScene.js';

function wired() {
  const scene = fakeScene();
  createState(scene);
  let refreshes = 0;
  // Like placement.refreshStats: recompute every person's stats (and count the calls).
  setupVibe(scene, () => { refreshes++; refreshTowerStats(scene.gameState); });
  const dev = { key: 'dev', stats: effectiveStats('dev') };
  const hr = { key: 'hr', stats: effectiveStats('hr') };
  scene.gameState.towers.push(dev, hr);
  return { scene, dev, hr, refreshes: () => refreshes };
}

describe('vibe code cheat', () => {
  it('turns vibe on and gives placed Developers 4× damage, HR unchanged', () => {
    const { scene, dev, hr, refreshes } = wired();
    scene.events.emit('cheat-activated', 'vibe');
    expect(scene.gameState.vibe).toBe(true);
    expect(dev.stats.damage).toBe(TOWERS.dev.damage * 4);
    expect(hr.stats.damage).toBe(TOWERS.hr.damage);
    expect(refreshes()).toBe(1);
  });

  it('typed twice is still 4×, not 16×', () => {
    const { scene, dev } = wired();
    scene.events.emit('cheat-activated', 'vibe');
    scene.events.emit('cheat-activated', 'vibe');
    expect(dev.stats.damage).toBe(TOWERS.dev.damage * 4);
  });

  it('other cheats do nothing here', () => {
    const { scene, dev, refreshes } = wired();
    scene.events.emit('cheat-activated', 'money');
    expect(scene.gameState.vibe).toBeFalsy();
    expect(dev.stats.damage).toBe(TOWERS.dev.damage);
    expect(refreshes()).toBe(0);
  });

  it('without a refresh callback it still recomputes the placed people', () => {
    const scene = fakeScene();
    createState(scene);
    setupVibe(scene);
    const dev = { key: 'dev', stats: effectiveStats('dev') };
    scene.gameState.towers.push(dev);
    scene.events.emit('cheat-activated', 'vibe');
    expect(dev.stats.damage).toBe(TOWERS.dev.damage * 4);
  });

  it('ignored after the run is over', () => {
    const { scene, dev, refreshes } = wired();
    scene.gameState.endGame();
    scene.events.emit('cheat-activated', 'vibe');
    expect(scene.gameState.vibe).toBeFalsy();
    expect(dev.stats.damage).toBe(TOWERS.dev.damage);
    expect(refreshes()).toBe(0);
  });
});
