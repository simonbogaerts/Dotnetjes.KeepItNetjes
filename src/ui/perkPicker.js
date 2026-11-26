// Owner: C — pick 1 of 3 perks after every cleared wave (phase 3, spec 5.5).
// Shown on 'perk-offer' (D's run progress), emits 'perk-pick' (id) and closes. Created from
// createOverlays, so it is pinned to the screen. While it is open, D keeps Next wave locked.
// Clicks never reach the map: Phaser fires the scene-wide 'pointerdown' (B's placement) even when a
// game object was hit, unless that object stops propagation — the shade and the cards do.
import { MAP_WIDTH, GAME_WIDTH, GAME_HEIGHT, COLORS } from '../config.js';
import { perkCard } from './perkText.js';

const DEPTH = 1980; // above the toast, below the end overlay (2000)
const CARD_W = 210;
const CARD_H = 170;
const GAP = 22;
const FONT = { fontFamily: 'monospace', color: '#ffffff', align: 'center' };

const stop = (pointer, x, y, event) => event?.stopPropagation?.();

export function createPerkPicker(scene) {
  let open = null;

  function close() {
    open?.destroy();
    open = null;
  }

  function show(ids) {
    close();
    const cy = GAME_HEIGHT / 2 + 10;
    const parts = [];
    const shade = scene.add.rectangle(0, 0, GAME_WIDTH, GAME_HEIGHT, 0x000000, 0.55).setOrigin(0)
      .setInteractive().on('pointerdown', stop);
    parts.push(shade);
    parts.push(scene.add.text(MAP_WIDTH / 2, cy - CARD_H / 2 - 40, 'Wave cleared! Pick a perk for this run', {
      ...FONT, fontSize: '18px', color: '#ffd700',
    }).setOrigin(0.5));

    const total = ids.length * CARD_W + (ids.length - 1) * GAP;
    ids.forEach((id, i) => {
      const { title, text, icon } = perkCard(id);
      const x = MAP_WIDTH / 2 - total / 2 + CARD_W / 2 + i * (CARD_W + GAP);
      const card = scene.add.rectangle(x, cy, CARD_W, CARD_H, COLORS.button).setStrokeStyle(2, COLORS.buttonEdge);
      parts.push(
        card,
        scene.add.text(x, cy - 46, icon, { fontSize: '30px' }).setOrigin(0.5),
        scene.add.text(x, cy + 2, title, { ...FONT, fontSize: '15px', color: '#ffd700', wordWrap: { width: CARD_W - 20 } }).setOrigin(0.5),
        scene.add.text(x, cy + 44, text, { ...FONT, fontSize: '12px', color: '#dddddd', wordWrap: { width: CARD_W - 24 } }).setOrigin(0.5),
      );
      card.setInteractive({ useHandCursor: true })
        .on('pointerover', () => card.setStrokeStyle(3, COLORS.uiAccent))
        .on('pointerout', () => card.setStrokeStyle(2, COLORS.buttonEdge))
        .on('pointerdown', stop)
        .on('pointerup', () => {
          if (!open) return;
          close();
          scene.events.emit('perk-pick', id);
        });
    });
    open = scene.add.container(0, 0, parts).setDepth(DEPTH);
  }

  scene.events.on('perk-offer', show);
  scene.events.on('game-over', close);
}
