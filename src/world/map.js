// Owner: A — tile/pixel helpers, path stepping, buildable cells and drawing for the run's map (scene.map,
// built by loadMap in mapLoader.js).
import { TILE, COLORS } from '../config.js';

// Tile centre -> pixel position.
export const tileToWorld = (c, r) => ({ x: c * TILE + TILE / 2, y: r * TILE + TILE / 2 });
export const worldToTile = (x, y) => ({ col: Math.floor(x / TILE), row: Math.floor(y / TILE) });

// Moves a point `move` px along `points`, starting from `pos` on segment `pos.segment`
// (the segment from points[segment] to points[segment + 1]). Pure; used by enemies and the car.
export function stepAlongPath(points, { x, y, segment }, move) {
  let moved = 0;
  let left = move;
  while (left > 0 && segment < points.length - 1) {
    const target = points[segment + 1];
    const dist = Math.hypot(target.x - x, target.y - y);
    if (dist <= left) {
      ({ x, y } = target);
      segment++;
      moved += dist;
      left -= dist;
    } else {
      x += ((target.x - x) / dist) * left;
      y += ((target.y - y) / dist) * left;
      moved += left;
      left = 0;
    }
  }
  return { x, y, segment, moved, done: segment >= points.length - 1 };
}

// B uses this for placement: a floor cell of this map, off every route, with no person on it yet.
export function isBuildable(scene, col, row) {
  if (!scene.map.isBuildableCell(col, row)) return false;
  return !scene.gameState.towers.some((t) => t.col === col && t.row === row);
}

const TILE_KIND = { B: 'floor', P: 'path', S: 'spawn', E: 'bell', X: 'furniture', W: 'wall', D: 'wall' };

export function drawMap(scene) {
  const { map } = scene;
  // The old small pizzeria still has its painted background; big maps are built from tiles.
  if (map.image && scene.textures.exists(map.image)) {
    scene.add.image(0, 0, map.image).setOrigin(0).setDisplaySize(map.width, map.height);
    return;
  }
  // Tiles from C (tile-floor, tile-path, …) when loaded; coloured squares otherwise.
  const g = scene.add.graphics();
  map.grid.forEach((line, r) => {
    [...line].forEach((ch, c) => {
      const kind = TILE_KIND[ch] ?? 'wall';
      const { x, y } = tileToWorld(c, r);
      if (scene.textures.exists(`tile-${kind}`)) {
        scene.add.image(x, y, `tile-${kind}`).setDisplaySize(TILE, TILE);
        return;
      }
      const color = kind === 'floor' ? COLORS.floor : ['path', 'spawn', 'bell'].includes(kind) ? COLORS.path : COLORS.table;
      g.fillStyle(color).fillRect(c * TILE, r * TILE, TILE, TILE);
    });
  });
  if (!scene.textures.exists('tile-bell')) g.fillStyle(COLORS.bell).fillCircle(map.bell.x, map.bell.y, TILE / 2 - 2);
}
