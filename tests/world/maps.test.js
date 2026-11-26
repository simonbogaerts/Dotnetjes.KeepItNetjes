import { describe, it, expect } from 'vitest';
import { loadMap, validateMap } from '../../src/world/mapLoader.js';
import { MAPS, MAP_IDS, pickMapId, MAP_ORDER, mapForRun } from '../../src/world/maps/index.js';
import { fitZoom } from '../../src/display/camera.js';
import { MAP_WIDTH, MAP_HEIGHT } from '../../src/config.js';
import { tileToWorld } from '../../src/world/map.js';

// 5×3 hand-made map: spawn top-left, bell bottom-right, one route along the edge.
const tiny = (overrides = {}) => ({
  id: 'tiny',
  name: 'Tiny',
  cols: 5,
  rows: 3,
  grid: ['SPPPP', 'BBXBP', 'BBBBE'],
  routes: [[[0, 0], [4, 0], [4, 2]]],
  ...overrides,
});

describe('validateMap', () => {
  it('a valid map has no errors', () => {
    expect(validateMap(tiny())).toEqual([]);
  });

  it('a route crossing furniture is an error naming the cell', () => {
    const errors = validateMap(tiny({ grid: ['SPPXP', 'BBXBP', 'BBBBE'] }));
    expect(errors).toHaveLength(1);
    expect(errors[0]).toMatch(/3,0/);
  });

  it('a diagonal step is an error', () => {
    expect(validateMap(tiny({ routes: [[[0, 0], [4, 0], [3, 1], [4, 2]]] })).join(' ')).toMatch(/diagonal|row or column/i);
  });

  it('a route that does not end on the bell is an error', () => {
    expect(validateMap(tiny({ routes: [[[0, 0], [4, 0], [4, 1]]] })).join(' ')).toMatch(/bell|E/);
  });

  it('a route that does not start on the spawn is an error', () => {
    expect(validateMap(tiny({ routes: [[[1, 0], [4, 0], [4, 2]]] })).join(' ')).toMatch(/spawn|S/);
  });

  it('size is only checked when asked', () => {
    expect(validateMap(tiny(), { size: [48, 32] }).join(' ')).toMatch(/48/);
  });

  it('every map is valid', () => {
    for (const id of MAP_IDS) expect(validateMap(MAPS[id]), id).toEqual([]);
  });
});

describe('loadMap', () => {
  const map = loadMap(tiny());

  it('has the map size in tiles and px', () => {
    expect(map).toMatchObject({ id: 'tiny', name: 'Tiny', cols: 5, rows: 3, width: 160, height: 96 });
  });

  it('routes are pixel points from the spawn to the bell', () => {
    expect(map.routes[0][0]).toEqual(tileToWorld(0, 0));
    expect(map.routes[0].at(-1)).toEqual(tileToWorld(4, 2));
    expect(map.spawn).toEqual(tileToWorld(0, 0));
    expect(map.bell).toEqual(tileToWorld(4, 2));
  });

  it('route length is the sum of its segments', () => {
    expect(map.routeLengths[0]).toBe(4 * 32 + 2 * 32);
  });

  it('isBuildableCell: floor yes, path and furniture no, outside no', () => {
    expect(map.isBuildableCell(0, 1)).toBe(true); // B
    expect(map.isBuildableCell(1, 0)).toBe(false); // P
    expect(map.isBuildableCell(2, 1)).toBe(false); // X
    expect(map.isBuildableCell(-1, 0)).toBe(false);
    expect(map.isBuildableCell(5, 0)).toBe(false);
  });
});

describe('map order', () => {
  it('Pizza Hut first, then the garage, then the abandoned office', () => {
    expect(MAP_ORDER).toEqual(['pizzeria', 'garage', 'office']);
  });

  it('mapForRun loops through the order', () => {
    expect([0, 1, 2, 3, 4].map(mapForRun)).toEqual(['pizzeria', 'garage', 'office', 'pizzeria', 'garage']);
  });

  it('every map in the order exists', () => {
    expect(MAP_ORDER.every((id) => MAPS[id])).toBe(true);
  });
});

describe('maps index', () => {
  it('pickMapId spreads over all ids', () => {
    expect(pickMapId(() => 0)).toBe(MAP_IDS[0]);
    expect(pickMapId(() => 0.999)).toBe(MAP_IDS.at(-1));
  });

  it('every listed map exists', () => {
    expect(MAP_IDS.every((id) => MAPS[id]?.id === id)).toBe(true);
  });
});

describe('the three painted maps', () => {
  const count = (def, letter) => def.grid.join('').split(letter).length - 1;

  it('there are three maps: pizzeria, office, garage', () => {
    expect([...MAP_IDS].sort()).toEqual(['garage', 'office', 'pizzeria']);
  });

  for (const id of ['pizzeria', 'office', 'garage']) {
    describe(id, () => {
      const def = MAPS[id];
      const map = loadMap(def);

      it('passes every map rule at 36×24', () => {
        expect(validateMap(def, { size: [36, 24] })).toEqual([]);
      });

      it('has a painted background and fits the map view when zoomed out', () => {
        expect(def.image).toBe(`map-${id}`);
        const zoom = fitZoom(map.width, map.height);
        expect(map.width * zoom).toBeCloseTo(MAP_WIDTH);
        expect(map.height * zoom).toBeCloseTo(MAP_HEIGHT);
      });

      it('has 1–4 different routes that share start and end', () => {
        expect(def.routes.length).toBeGreaterThanOrEqual(1);
        expect(def.routes.length).toBeLessThanOrEqual(4);
        const keys = def.routes.map((r) => JSON.stringify(r));
        expect(new Set(keys).size).toBe(def.routes.length);
        expect(new Set(def.routes.map((r) => JSON.stringify(r[0]))).size).toBe(1);
        expect(new Set(def.routes.map((r) => JSON.stringify(r.at(-1)))).size).toBe(1);
      });

      it('exactly one spawn and one bell', () => {
        expect([count(def, 'S'), count(def, 'E')]).toEqual([1, 1]);
      });

      it('has room to build: at least 150 buildable cells', () => {
        let n = 0;
        for (let r = 0; r < map.rows; r++) for (let c = 0; c < map.cols; c++) if (map.isBuildableCell(c, r)) n++;
        expect(n).toBeGreaterThanOrEqual(150);
      });

      it('every path cell belongs to a route (no dead-end path tiles)', () => {
        for (let r = 0; r < map.rows; r++) for (let c = 0; c < map.cols; c++) {
          if ('PSE'.includes(def.grid[r][c])) expect(map.isRouteCell(c, r), `${c},${r}`).toBe(true);
        }
      });
    });
  }
});
