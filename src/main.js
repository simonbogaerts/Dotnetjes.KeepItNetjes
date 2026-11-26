import Phaser from 'phaser';
import { GAME_WIDTH, GAME_HEIGHT } from './config.js';
import HubScene from './scenes/HubScene.js';
import GameScene from './scenes/GameScene.js';

// The game keeps its own GAME_WIDTH × GAME_HEIGHT coordinates; the Scale Manager stretches the canvas
// to fit the window (aspect ratio kept, centred) and maps pointer positions back for us.
export const game = new Phaser.Game({
  type: Phaser.AUTO,
  parent: 'game',
  pixelArt: true,
  backgroundColor: '#000000',
  scale: {
    mode: Phaser.Scale.FIT,
    autoCenter: Phaser.Scale.CENTER_BOTH,
    width: GAME_WIDTH,
    height: GAME_HEIGHT,
    fullscreenTarget: 'game', // #game holds the ⛶ button too, so it stays visible in fullscreen
  },
  scene: [HubScene, GameScene], // the first scene starts: the between-runs screen (phase 3)
});

// ⛶ button in the page corner (outside the canvas; no keyboard shortcut — letters are for cheat codes).
const fullscreenButton = document.getElementById('fullscreen');
if (fullscreenButton) {
  if (!game.device.fullscreen.available) fullscreenButton.hidden = true;
  fullscreenButton.addEventListener('click', () => {
    game.scale.toggleFullscreen();
    fullscreenButton.blur(); // give the keyboard back to the game so typed cheats still arrive
  });
}
