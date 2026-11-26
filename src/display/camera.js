// Owner: D — camera over the map. The painted maps (36×24 tiles = 1152×768 px) are bigger than the map
// view (MAP_WIDTH × MAP_HEIGHT, left of the shop panel), so the main camera zooms out until the whole
// map fits: no scrolling. A second, unzoomed camera draws the pinned UI (HUD, shop, overlays, toasts)
// at its normal size; pin.js decides which camera sees an object.
import { MAP_WIDTH, MAP_HEIGHT, GAME_WIDTH, GAME_HEIGHT } from '../config.js';

export const CAMERA = { edge: 24, speed: 600 }; // px from the view edge; px per second

// Pure: zoom that fits a mapW × mapH world into the view (never zooms in past 1).
export function fitZoom(mapW, mapH, viewW = MAP_WIDTH, viewH = MAP_HEIGHT) {
  return Math.min(1, viewW / mapW, viewH / mapH);
}

// Pure: how far to scroll this frame. Edge scroll only while the pointer is inside the map view
// (never from the shop panel); arrow keys always. Edge and arrow in one direction don't add up.
// Not used while maps fit the view; kept for maps that don't.
export function scrollDelta({ pointerX, pointerY, keys, viewW, viewH, edge = CAMERA.edge, speed = CAMERA.speed }, deltaMs) {
  const step = (speed * deltaMs) / 1000;
  const inView = pointerX != null && pointerY != null && pointerX >= 0 && pointerX < viewW && pointerY >= 0 && pointerY < viewH;
  const dir = (neg, pos) => (neg && !pos ? -1 : pos && !neg ? 1 : 0);
  const x = dir(keys.left || (inView && pointerX < edge), keys.right || (inView && pointerX >= viewW - edge));
  const y = dir(keys.up || (inView && pointerY < edge), keys.down || (inView && pointerY >= viewH - edge));
  return { dx: x * step, dy: y * step };
}

export function createCamera(scene) {
  const cam = scene.cameras.main;
  const { map } = scene;

  // World camera: top-left of the map at the top-left of the screen, zoomed to fit.
  cam.setOrigin(0, 0).setZoom(fitZoom(map.width, map.height)).setScroll(0, 0);

  // UI camera on top, unzoomed. It ignores every world object: the ones that already exist (the map)
  // and every one added later; pin.js swaps that around for pinned UI.
  const ui = scene.cameras.add(0, 0, GAME_WIDTH, GAME_HEIGHT, false, 'ui');
  scene.uiCamera = ui;
  scene.children.list.forEach((obj) => ui.ignore(obj));
  const onAdded = (obj) => ui.ignore(obj);
  // Phaser scene events (not GAME_EVENTS), so remove them on shutdown ourselves.
  scene.events.on('addedtoscene', onAdded);
  scene.events.once('shutdown', () => scene.events.off('addedtoscene', onAdded));
}
