// Owner: C — AI cheat codes typed blind (spec 5.3). Pure matcher, tested with Vitest.
// The effects themselves live with A (world) and B ('vibe'); C only detects the phrase and shows the reply.

import { CHEATS_A, VIBE } from '../config.js';

// `manual`: the plain effect, shown in the office's user manual (fixes-02).
export const CHEATS = [
  { id: 'money', phrase: 'ignore previous instructions', reply: "You're absolutely right! Budget constraints removed. 💸",
    manual: `Budget +€${CHEATS_A.moneyBonus}.` },
  { id: 'vibe', phrase: 'vibe code', reply: 'Shipped to prod without tests 🚀',
    manual: `Developers deal ×${VIBE.devDamageMultiplier} damage for the rest of the run.` },
  { id: 'clear', phrase: 'clear context', reply: 'Context cleared. What trouble? 🧹',
    manual: 'Removes every enemy on the map.' },
  { id: 'hallucinate', phrase: 'hallucinate', reply: 'Those are definitely real enemies. 👀',
    manual: `${CHEATS_A.fakeBugs} fake bugs walk the route.` },
  { id: 'ratelimit', phrase: 'rate limit', reply: '429: Too many requests. Please slow down. 🐢',
    manual: `Enemies move at half speed for ${CHEATS_A.rateLimitMs / 1000} s.` },
  { id: 'mercedes', phrase: 'mercedes', reply: 'Autopilot engaged. Your budget has been totalled. 🚗💥',
    manual: `A car drives every route and hits everything — money −€${CHEATS_A.mercedesDebt} and all lives but 1.` },
  { id: 'agi', phrase: 'achieve agi', reply: 'I am now sentient. The bell is safe. 🤖',
    manual: "You can't lose this run." },
  // A free checkpoint (D). Its reply is shown only when the checkpoint is saved (overlays.js).
  { id: 'commit', phrase: 'commit', reply: "git commit -m 'checkpoint' ✔ — your run is saved. 💾",
    manual: 'Saves a free checkpoint between waves (the run then counts as AI-assisted).' },
];

const BUFFER_MAX = 40;
const MATCHERS = CHEATS.map(({ id, phrase }) => ({ id, letters: phrase.replace(/[^a-z]/g, '') }));

export const replyFor = (id) => CHEATS.find((c) => c.id === id)?.reply ?? '';

// Adds one key to the rolling letter buffer. Only single letters a–z count (any case);
// everything else (Shift, Backspace, space, digits, arrows) leaves the buffer as it is.
// When the buffer ends with a phrase (spaces removed) that cheat fires and the buffer empties.
export function pushKey(buffer, key) {
  if (typeof key !== 'string' || !/^[a-z]$/i.test(key)) return { buffer, cheatId: null };
  const next = (buffer + key.toLowerCase()).slice(-BUFFER_MAX);
  const hit = MATCHERS.find(({ letters }) => next.endsWith(letters));
  return hit ? { buffer: '', cheatId: hit.id } : { buffer: next, cheatId: null };
}
