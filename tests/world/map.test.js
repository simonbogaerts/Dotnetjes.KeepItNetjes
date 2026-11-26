import { describe, it, expect } from 'vitest';
import { stepAlongPath, isBuildable } from '../../src/world/map.js';
import { fakeScene } from '../helpers/fakeScene.js';
import { createState } from '../../src/state.js';

const L = [{ x: 0, y: 0 }, { x: 10, y: 0 }, { x: 10, y: 10 }];

describe('stepAlongPath', () => {
  it('moves along the corner of the path', () => {
    expect(stepAlongPath(L, { x: 0, y: 0, segment: 0 }, 15)).toEqual({ x: 10, y: 5, segment: 1, moved: 15, done: false });
  });

  it('stops at the end and reports done', () => {
    expect(stepAlongPath(L, { x: 0, y: 0, segment: 0 }, 100)).toEqual({ x: 10, y: 10, segment: 2, moved: 20, done: true });
  });
});

describe('isBuildable (scene.map + people)', () => {
  it('floor yes, path no, a tile with a person no', () => {
    const scene = fakeScene();
    createState(scene);
    expect(scene.map.grid[1][1]).toBe('B');
    expect(scene.map.grid[3][44]).toBe('P');
    expect(isBuildable(scene, 1, 1)).toBe(true);
    expect(isBuildable(scene, 44, 3)).toBe(false);
    scene.gameState.towers.push({ col: 1, row: 1 });
    expect(isBuildable(scene, 1, 1)).toBe(false);
  });
});
