// Owner: B — selling people between waves.
// canSell is pure; setupSelling wires events (both tested with Vitest on fakeScene).
import { sellRefund } from './rules.js';

// Can the selected tower be sold right now?
export function canSell(tower, state) {
  if (!tower) return { ok: false, reason: 'none' };
  if (state.waveActive) return { ok: false, reason: 'wave' };
  return { ok: true, reason: null };
}

// Listens for 'sell-request' (C's Sell button) and sells the selected person.
// `placement` is what setupPlacement returns: { removeTower, select }.
export function setupSelling(scene, placement) {
  let selected = null;
  scene.events.on('tower-selected', (tower) => {
    selected = tower;
  });

  scene.events.on('sell-request', () => {
    const state = scene.gameState;
    if (state.over || !canSell(selected, state).ok) return;
    const tower = selected;
    selected = null; // a second click in the same frame finds nothing to sell
    const refund = sellRefund(tower);
    state.earn(refund);
    placement.removeTower(tower);
    scene.events.emit('tower-sold', tower, refund);
    placement.select(null);
  });
}
