// Owner: C — shop panel background and budget / lives / wave (+ AI-assisted tag) at the top of it.
import { MAP_WIDTH, SHOP_WIDTH, GAME_HEIGHT, COLORS } from '../config.js';
import { hudLines } from './hudText.js';

export const HUD_HEIGHT = 84; // the shop starts below this (room for warrants + "AI-assisted")

// Colour per HUD line: budget, lives, wave, warrants this run, AI tag.
const LINE_COLORS = ['#ffd700', '#ff7777', '#ffffff', '#9fd99f', '#c9a0ff'];

export function createHud(scene) {
  const { gameState } = scene;
  scene.add.rectangle(MAP_WIDTH, 0, SHOP_WIDTH, GAME_HEIGHT, COLORS.uiBar).setOrigin(0);
  scene.add.rectangle(MAP_WIDTH, 0, 2, GAME_HEIGHT, COLORS.uiAccent).setOrigin(0);

  const style = { fontFamily: 'monospace', fontSize: '14px' };
  const lines = LINE_COLORS.map((color, i) => scene.add.text(MAP_WIDTH + 14, 6 + i * 15, '', { ...style, color }));

  const render = () => {
    const text = hudLines(gameState);
    lines.forEach((line, i) => line.setText(text[i] ?? ''));
  };
  render();
  // A's cheat handler runs before the HUD's, so gameState.cheated is already set on 'cheat-activated'.
  ['money-changed', 'lives-changed', 'wave-changed', 'warrants-earned', 'cheat-activated']
    .forEach((e) => scene.events.on(e, render));
}
