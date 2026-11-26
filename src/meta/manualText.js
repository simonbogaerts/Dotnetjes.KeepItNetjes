// Owner: D — the user manual shown in the office (fixes-02). Pure text, tested with Vitest.
import { CHEATS } from '../ui/cheats.js';

const CONTROLS = [
  'Hire: click a person in the shop, then a free floor tile. Right-click or Esc cancels.',
  'Click a placed person to select it. Sell works between waves only (25 % back).',
  'Abilities: click one (or press 1 2 3), then click the map. Esc or right-click cancels.',
  'Arrow keys scroll the map.',
  '1× / 2× switches the game speed.',
  'From wave 5: Normal pays gold, Elite pays extra warrants 🎫.',
  'Pick a perk every 5th wave — Next wave waits for it.',
  'Give up: two clicks within 3 s.',
  '⛶ in the page corner toggles fullscreen.',
];

const JAILBREAK = { phrase: 'jailbreak', text: 'Office only: unlocks everything, +99 warrants.' };

export function manualPages() {
  return {
    controls: [...CONTROLS],
    cheatsIntro: 'Type these anywhere during a run — no text box needed. A run with a cheat earns no more warrants.',
    cheats: [...CHEATS.map(({ phrase, manual }) => ({ phrase, text: manual })), JAILBREAK],
  };
}
