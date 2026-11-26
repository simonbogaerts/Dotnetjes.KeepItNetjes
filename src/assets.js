// Owner: C — load every sprite here so other modules can reference them by key.
// Only list files that actually exist in public/assets/sprites/ (avoids 404 noise).
const SPRITES = [
  // Painted maps (2304×1536 = 36×24 tiles of 64 px, drawn at half size; one is picked per game).
  'map-pizzeria', 'map-office', 'map-garage',
  // Map light effects: office ceiling lights (flicker) and the garage lift lamp (blinks).
  'fx-office-light', 'fx-lift-light',
  // Light support person (64×64) and the glow it casts (drawn at its light radius).
  'light', 'fx-light-glow',
  // Map tiles for the tile-built maps (32×32, made by tools/make-tiles.mjs; A's drawMap uses tile-<kind>).
  'tile-floor', 'tile-path', 'tile-wall', 'tile-furniture', 'tile-spawn', 'tile-bell',
  // People / towers (64×64 source, shown at 32 px).
  'dev', 'hr', 'bm', 'tm', 'ceo',
  // Projectiles per person (48×48 source).
  'proj-dev', 'proj-hr', 'proj-bm', 'proj-tm', 'proj-ceo',
  // Effects.
  'fx-ring', // Business Manager ring
  'fx-fired', // CEO "FIRED" stamp
  'fx-stun', // HR stun
  'fx-puddle', // thrown wine puddle (slow)
  // Enemies (64×64 source): bug = 404 Ghost (weakest), ticket = Bug Report, legacy = Memory Leak.
  'bug', 'ticket', 'legacy',
  // Boss every 5 waves: Kernel Panic (128×128), and its enraged look below half HP.
  'deadline', 'deadline-enraged',
  // Self-driving car for the 'mercedes' cheat (48×48, made by tools/make-car.mjs).
  'car',
  // TODO(C): 'wine-icon'.
];

export function preloadAssets(scene) {
  SPRITES.forEach((key) => scene.load.image(key, `assets/sprites/${key}.png`));
}

// Image for `key` scaled to `size` px when loaded, otherwise a coloured placeholder square.
export function makeSprite(scene, key, x, y, fallbackColor, size) {
  if (scene.textures.exists(key)) {
    return scene.add.image(x, y, key).setDisplaySize(size, size);
  }
  return scene.add.rectangle(x, y, size, size, fallbackColor);
}
