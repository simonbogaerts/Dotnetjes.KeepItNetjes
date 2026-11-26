// Owner: C — pure HUD text and Sell button rules (no Phaser), tested with Vitest.
import { sellRefund } from '../people/rules.js';

// -500 -> '-€500' (not '€-500').
export const formatMoney = (money) => `${money < 0 ? '-' : ''}€${Math.abs(money)}`;

// One line per item, as the side panel shows them.
export function hudLines({ money, lives, wave, totalWaves, endless, cheated, warrantsEarned }) {
  const lines = [
    `Budget: ${formatMoney(money)}`,
    `Lives: ${lives}`,
    endless ? `Wave: ${wave} ∞` : `Wave: ${wave}/${totalWaves}`,
  ];
  if (warrantsEarned !== undefined) lines.push(`🎫 +${warrantsEarned} this run`); // phase 3
  if (cheated) lines.push('🤖 AI-assisted');
  return lines;
}

// The whole HUD on one line (plan C6 contract).
export const formatHud = (state) => hudLines(state).join('   ');

// Sell button for the selected person: hidden with nothing selected, locked during a wave.
export function sellButtonState(tower, { waveActive, over }) {
  if (!tower) return { visible: false, enabled: false, label: '' };
  return { visible: true, enabled: !waveActive && !over, label: `Sell €${sellRefund(tower)}` };
}
