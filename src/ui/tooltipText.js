// Owner: C — hover tooltip text for the people in the shop (pure, tested with Vitest).
// Stats are the effective ones (levels × perks × vibe), computed at hover time from gameState.
import { TOWERS } from '../config.js';
import { towerStats } from '../people/stats.js';
import { hirePrice } from '../meta/progress.js';

export const ROLE_BLURBS = {
  dev: 'Fast single-target shooter. Cheap, steady damage.',
  hr: 'Hits every enemy in range at once.',
  bm: 'Long range, slow, heavy hits.',
  tm: 'Serves wine: people in range deal more damage. Does not attack.',
  ceo: 'Strong, fast and long range.',
  light: 'Lights up the dark office: monsters in its light can be seen and hit.',
};

function statsLine(key, s) {
  if (TOWERS[key].support) return `Light radius ${Math.round(s.range)}`;
  const range = `Range ${Math.round(s.range)}`;
  if (TOWERS[key].mode === 'buff') return `${range} · Buff ×${s.buff.toFixed(2)}`;
  const parts = [range, `Damage ${Math.round(s.damage)}`, `${(1000 / s.fireMs).toFixed(1)} hits/s`];
  return parts.join(' · ');
}

export function personTooltip(key, state) {
  const def = TOWERS[key];
  const lines = [ROLE_BLURBS[key], statsLine(key, towerStats(state, key))];
  if (def.limit === 1) lines.push('Only one allowed');
  lines.push(`€${hirePrice(key, state.progress)}`);
  return { title: def.name, lines };
}
