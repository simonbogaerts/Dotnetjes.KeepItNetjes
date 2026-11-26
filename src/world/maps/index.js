// Owner: A — the maps a run can be played on, in a fixed order per run (MAP_ORDER).
// Painted maps: 36×24 tiles (1152×768 px world); the camera zooms out so the whole map fits the view.
import pizzeria from './pizzeria.json';
import office from './office.json';
import garage from './garage.json';

export const MAPS = { pizzeria, office, garage };

// Runs go through the maps in this order (Pizza Hut is the introduction), then loop.
// The hub keeps the position in the saved progress (progress.nextMap).
export const MAP_ORDER = ['pizzeria', 'garage', 'office'];
export const mapForRun = (n) => MAP_ORDER[n % MAP_ORDER.length];
export const MAP_IDS = Object.keys(MAPS);

export function pickMapId(rng = Math.random) {
  return MAP_IDS[Math.min(MAP_IDS.length - 1, Math.floor(rng() * MAP_IDS.length))];
}
