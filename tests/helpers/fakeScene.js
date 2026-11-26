// A tiny stand-in for a Phaser scene, so game logic can be tested without Phaser or a browser.
// Shared test helper: B and C may import it too.

// Shapes (rectangle, circle) have no setTint in Phaser — only images do — so the fake mirrors that.
function fakeGameObject(x = 0, y = 0, { shape = false } = {}) {
  const obj = {
    x,
    y,
    calls: [],
    destroyed: false,
    setPosition(nx, ny) { obj.x = nx; obj.y = ny; obj.calls.push(['setPosition', nx, ny]); return obj; },
    setAlpha(a) { obj.calls.push(['setAlpha', a]); return obj; },
    setTint(t) { obj.calls.push(['setTint', t]); return obj; },
    clearTint() { obj.calls.push(['clearTint']); return obj; },
    setDepth(d) { obj.calls.push(['setDepth', d]); return obj; },
    destroy() { obj.destroyed = true; obj.calls.push(['destroy']); },
    setDisplaySize(w, h) { obj.calls.push(['setDisplaySize', w, h]); return obj; },
    setFillStyle(c) { obj.calls.push(['setFillStyle', c]); return obj; },
    setSize(w, h) { obj.calls.push(['setSize', w, h]); return obj; },
    setOrigin(ox, oy) { obj.calls.push(['setOrigin', ox, oy]); return obj; },
    setStrokeStyle(w, c) { obj.calls.push(['setStrokeStyle', w, c]); return obj; },
  };
  if (shape) {
    delete obj.setTint;
    delete obj.clearTint;
  } else {
    delete obj.setFillStyle;
  }
  return obj;
}

import { loadMap } from '../../src/world/mapLoader.js';
// The old 48×32 tile pizzeria (3 branching routes), kept as a fixture: route/cheat/trait tests need it.
import tileMap from './tileMap.json';

export function fakeScene() {
  const listeners = {};
  const emitted = [];
  return {
    events: {
      emitted,
      // Like Phaser's EventEmitter: returns true when at least one listener handled the event.
      emit(event, ...args) {
        emitted.push([event, ...args]);
        const fns = listeners[event] || [];
        fns.forEach((fn) => fn(...args));
        return fns.length > 0;
      },
      on(event, fn) {
        (listeners[event] ||= []).push(fn);
      },
      // Like Phaser's EventEmitter.off(event) without a handler: removes all listeners of that event.
      off(event) {
        delete listeners[event];
      },
    },
    time: { now: 0 },
    gameTime: 0, // GameScene's game clock (ms of game time, scaled by 2x speed)
    map: loadMap(tileMap), // GameScene sets scene.map for the run's map
    lighting: { lights: [], isLit: () => true, update() {} }, // not dark: everything lit
    textures: { exists: () => false },
    add: {
      circle: (x, y) => fakeGameObject(x, y, { shape: true }),
      image: (x, y, key) => Object.assign(fakeGameObject(x, y), { key }),
      rectangle: (x, y) => fakeGameObject(x, y, { shape: true }),
    },
  };
}

// Convenience: how many times an event was emitted, and with what.
export const emitsOf = (scene, event) => scene.events.emitted.filter(([e]) => e === event);
