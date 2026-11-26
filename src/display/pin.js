// Owner: D — keeps UI on the screen while the camera scrolls over a big map (phase 3, spec 5.3).
//
// pinNew(scene, fn): every display object added to the scene while fn runs gets setScrollFactor(0)
// (container children too). Listeners that fn registers on scene.events / scene.input /
// scene.input.keyboard are wrapped the same way, so objects a UI module creates LATER (the end
// overlay on 'game-over', the AI toast on a key press) are pinned as well.
// A world effect created from a pinned module (e.g. a smoke puff at a map position) must be wrapped
// in inWorld(obj) so it stays on the map.

// Pinned UI is drawn above every world object (the world scrolls UNDER the shop panel): the highest
// world depth is 1100 (damage numbers). UI that already sits higher (AI toast 1950, start/end
// overlays 2000) keeps its depth.
export const UI_DEPTH = 1500;

// Marks a world object created inside pinned code, so pinNew leaves it on the map.
export function inWorld(obj) {
  obj.keepInWorld = true;
  return obj;
}

function pin(obj, topLevel = true) {
  if (obj.keepInWorld) return;
  obj.setScrollFactor?.(0);
  // With the UI camera (camera.js): seen only by it, not by the zoomed world camera.
  const cams = obj.scene?.cameras;
  if (obj.scene?.uiCamera && cams?.main) obj.cameraFilter = cams.main.id;
  if (topLevel && (obj.depth ?? 0) < UI_DEPTH) obj.setDepth?.(UI_DEPTH);
  obj.list?.forEach((child) => pin(child, false)); // container children
}

// Runs fn and pins whatever it added to the display list.
function pinAdded(scene, fn) {
  const before = new Set(scene.children.list);
  try {
    return fn();
  } finally {
    for (const obj of scene.children.list) if (!before.has(obj)) pin(obj);
  }
}

// While fn runs, on/once on these emitters wrap their handler in pinAdded.
function wrapListeners(scene) {
  const emitters = [scene.events, scene.input, scene.input?.keyboard].filter(Boolean);
  const originals = emitters.map((em) => ({ em, on: em.on, once: em.once }));
  for (const { em, on, once } of originals) {
    const wrap = (register) => function (event, handler, context) {
      const pinned = function (...args) {
        return pinAdded(scene, () => handler.apply(this, args));
      };
      return register.call(em, event, pinned, context);
    };
    em.on = wrap(on);
    em.once = wrap(once);
  }
  return () => originals.forEach(({ em, on, once }) => { em.on = on; em.once = once; });
}

export function pinNew(scene, fn) {
  const restore = wrapListeners(scene);
  try {
    return pinAdded(scene, fn);
  } finally {
    restore();
  }
}
