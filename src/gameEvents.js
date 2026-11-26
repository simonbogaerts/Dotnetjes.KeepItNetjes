// Owner: A — every custom event modules send on scene.events (see spec 6.2 + plans overview).
// Phaser keeps scene.events listeners across scene.restart(), so GameScene clears these on
// shutdown; otherwise each restart would add another copy of every listener.
export const GAME_EVENTS = [
  'money-changed', 'lives-changed', 'wave-changed', 'wave-cleared',
  'enemy-killed', 'enemy-leaked', 'next-wave', 'shop-select',
  'tower-placed', 'tower-selected', 'tower-upgraded', 'upgrade-buy',
  'tower-shot', 'game-over',
  // Round 2 (round-2 overview contract)
  'enemy-hit', 'speed-toggle', 'speed-changed', 'cheat-activated', 'mercedes-crash',
  'endless-start', 'endless-started', 'sell-request', 'tower-sold',
  // Phase 3 (phase-3 overview contract). upgrade-buy, tower-upgraded, endless-start(ed) go in A16.
  'perk-offer', 'perk-pick', 'perks-changed', 'warrants-earned', 'ability-select', 'ability-used', 'give-up',
  // Checkpoints
  'checkpoint-set', 'checkpoint-saved', 'checkpoint-refused',
  // Map gimmicks: office darkness
  'enemy-lit', 'light-changed',
  // Boss
  'boss-enraged',
];

// Removes only our game listeners; Phaser's own scene events (update, shutdown, ...) stay.
export function clearGameListeners(events) {
  GAME_EVENTS.forEach((name) => events.off(name));
}
