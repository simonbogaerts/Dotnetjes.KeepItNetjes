// Owner: C — pure shop button rules (no Phaser), tested with Vitest.
import { ABILITIES, FIXED_WAVES } from '../config.js';
import { canBuy } from '../people/rules.js';
import { canUseAbility, abilityCost, abilityCooldownMs } from '../people/abilities.js';
import { checkpointRefusal } from '../meta/checkpoint.js';

export const GIVE_UP_CONFIRM_MS = 3000;

// State of a person button: 'available' | 'locked' | 'too-expensive' | 'limit-reached'.
export function buttonState(key, { money, towers, progress = null }) {
  const { ok, reason } = canBuy(key, money, towers, progress);
  if (ok) return 'available';
  return { locked: 'locked', limit: 'limit-reached' }[reason] ?? 'too-expensive';
}

// Next-wave buttons (phase 3): one button for the fixed waves 1–4, then Normal / Elite. Locked during a
// wave, while a perk must be picked, and after the run.
export function waveButtons({ wave, waveActive, perkPending, over }) {
  return {
    mode: wave + 1 > FIXED_WAVES ? 'choice' : 'single',
    enabled: !waveActive && !perkPending && !over,
  };
}

// One ability button: 'locked' (unlock in the hub, shows the warrant cost) | 'cooldown' (cooldownLeft =
// share still to go, 0–1) | 'money' | 'ready'. `now` = scene.gameTime.
export function abilityButtonState(id, state, now) {
  const perks = state.perks ?? [];
  const price = `€${abilityCost(id, perks)}`;
  const { reason } = canUseAbility(id, state, now);
  if (reason === 'locked') return { state: 'locked', label: `${ABILITIES[id].unlock} 🎫`, cooldownLeft: 0 };
  if (reason === 'cooldown') {
    const left = state.abilityReadyAt[id] - now;
    return { state: 'cooldown', label: `${Math.ceil(left / 1000)}s`, cooldownLeft: Math.min(1, left / abilityCooldownMs(id, perks)) };
  }
  if (reason === 'money') return { state: 'money', label: price, cooldownLeft: 0 };
  return { state: 'ready', label: price, cooldownLeft: 0 };
}

// Checkpoint button (📍 €100): same rule as D's checkpoint-set handler. reason null | 'wave' | 'perk' | 'over' | 'money'.
export function checkpointButton(state) {
  const reason = checkpointRefusal(state);
  return { enabled: reason === null, reason };
}

// Give up: the first click arms the button, a second click within 3 s confirms.
export function armGiveUp(armedAt, now) {
  return armedAt !== null && now - armedAt < GIVE_UP_CONFIRM_MS ? 'confirm' : 'arm';
}
