// Owner: A — map files (src/world/maps/*.json) → the map a run plays on (scene.map). Pure.
// Grid letters: B floor (buildable), P path, S spawn, E bell, X furniture, W wall, D door (a wall).
// Routes: lists of [col, row] waypoints from the S to the E, joined by straight H/V lines.
import { TILE } from '../config.js';

const LETTERS = new Set(['B', 'P', 'S', 'E', 'X', 'W', 'D']);
const WALKABLE = new Set(['P', 'S', 'E']);

const tileCentre = (c, r) => ({ x: c * TILE + TILE / 2, y: r * TILE + TILE / 2 });

function findLetter(grid, letter) {
  const found = [];
  grid.forEach((line, r) => [...line].forEach((ch, c) => ch === letter && found.push([c, r])));
  return found;
}

// Every [col, row] a route passes through, in order.
function routeCells(route) {
  const cells = [];
  for (let i = 0; i < route.length - 1; i++) {
    const [c1, r1] = route[i];
    const [c2, r2] = route[i + 1];
    const steps = Math.max(Math.abs(c2 - c1), Math.abs(r2 - r1));
    for (let s = i === 0 ? 0 : 1; s <= steps; s++) cells.push([c1 + Math.sign(c2 - c1) * s, r1 + Math.sign(r2 - r1) * s]);
  }
  return cells;
}

// All rule violations of a map definition (spec 5.2); [] = valid.
export function validateMap(def, { size } = {}) {
  const errors = [];
  const { grid = [], routes = [], cols, rows } = def;
  if (size && (cols !== size[0] || rows !== size[1])) errors.push(`size is ${cols}×${rows}, expected ${size[0]}×${size[1]}`);
  if (grid.length !== rows) errors.push(`grid has ${grid.length} rows, expected ${rows}`);
  grid.forEach((line, r) => {
    if (line.length !== cols) errors.push(`grid row ${r} has ${line.length} cells, expected ${cols}`);
    [...line].forEach((ch, c) => LETTERS.has(ch) || errors.push(`unknown letter '${ch}' at ${c},${r}`));
  });
  const spawns = findLetter(grid, 'S');
  const bells = findLetter(grid, 'E');
  if (spawns.length !== 1) errors.push(`expected exactly one spawn S, found ${spawns.length}`);
  if (bells.length !== 1) errors.push(`expected exactly one bell E, found ${bells.length}`);
  if (routes.length < 1) errors.push('no routes');

  routes.forEach((route, i) => {
    const [first, last] = [route[0], route.at(-1)];
    if (!first || grid[first[1]]?.[first[0]] !== 'S') errors.push(`route ${i} does not start on the spawn S`);
    if (!last || grid[last[1]]?.[last[0]] !== 'E') errors.push(`route ${i} does not end on the bell E`);
    for (let k = 0; k < route.length - 1; k++) {
      const [c1, r1] = route[k];
      const [c2, r2] = route[k + 1];
      if (c1 !== c2 && r1 !== r2) errors.push(`route ${i} step ${k} goes diagonal (${c1},${r1} → ${c2},${r2}); waypoints must share a row or column`);
    }
    for (const [c, r] of routeCells(route)) {
      const ch = grid[r]?.[c];
      if (!WALKABLE.has(ch)) errors.push(`route ${i} crosses ${c},${r} ('${ch ?? 'outside'}'), which is not P, S or E`);
    }
  });
  return errors;
}

const pathLength = (points) => points.slice(1).reduce((sum, p, i) => sum + Math.hypot(p.x - points[i].x, p.y - points[i].y), 0);

// The map a run plays on: sizes, pixel routes and their lengths, spawn/bell, buildable cells.
export function loadMap(def) {
  const routes = def.routes.map((route) => route.map(([c, r]) => tileCentre(c, r)));
  const onRoute = new Set(def.routes.flatMap((route) => routeCells(route).map(([c, r]) => `${c},${r}`)));
  const [spawn] = findLetter(def.grid, 'S');
  const [bell] = findLetter(def.grid, 'E');
  return {
    id: def.id,
    name: def.name,
    image: def.image ?? null, // painted background (texture key); tile maps have none
    dark: def.dark ?? false, // office darkness: monsters only visible / hittable near a lamp
    lights: def.lights ?? [], // flickering ceiling lights { x, y, image } in world px (office)
    blinkers: def.blinkers ?? [], // blinking lamps { x, y, image } in world px (garage lift)
    cols: def.cols,
    rows: def.rows,
    width: def.cols * TILE,
    height: def.rows * TILE,
    grid: def.grid,
    routes,
    routeLengths: routes.map(pathLength),
    spawn: tileCentre(...spawn),
    bell: tileCentre(...bell),
    isRouteCell: (col, row) => onRoute.has(`${col},${row}`),
    isBuildableCell(col, row) {
      if (col < 0 || row < 0 || col >= def.cols || row >= def.rows) return false;
      return def.grid[row][col] === 'B' && !onRoute.has(`${col},${row}`);
    },
  };
}
