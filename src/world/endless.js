// Owner: A — generated waves (wave 5 and up, phase 3; round 2 spec 5.4). Pure.
import { ENDLESS } from '../config.js';

// Wave n (n >= 5): more of everything every wave, tougher enemies, a Deadline every bossEvery waves.
// Per-wave counts and the HP step live in config ENDLESS, so balancing only touches config.
export function generateWave(n) {
  const groups = [
    { type: 'bug', count: 4 + ENDLESS.bugPerWave * n },
    { type: 'ticket', count: ENDLESS.ticketPerWave * (n - 1) },
    { type: 'legacy', count: ENDLESS.legacyPerWave * n },
  ];
  if (n % ENDLESS.bossEvery === 0) groups.push({ type: 'deadline', count: 1 });
  return { groups, hpMultiplier: 1 + ENDLESS.hpStep * (n - 5) };
}
