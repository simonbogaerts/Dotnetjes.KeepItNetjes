// Owner: C — blind-typed AI cheat codes (spec 5.3): no input box, no pause.
// Letters go into a rolling buffer (cheats.js); a match emits 'cheat-activated' (id), plays the
// cheat sound and shows the AI reply as a chat-bubble toast. A and B apply the effects.
// Also the Mercedes crash: shake, smoke and crash sound on 'mercedes-crash'.
import { MAP_WIDTH } from '../config.js';
import { playSfx } from '../sound.js';
import { pushKey, replyFor } from './cheats.js';
import { inWorld } from '../display/pin.js';

const TOAST_MS = 2500;
const TOAST_DEPTH = 1950; // above the game, below start/end overlays
const SMOKE = [0x9a9a9a, 0x6e6e6e, 0xc4c4c4];

// Chat bubble with a 🤖 avatar at the top centre of the map. Returns a container.
function makeToast(scene, text) {
  const label = scene.add.text(0, 0, text, {
    fontFamily: 'monospace', fontSize: '13px', color: '#1a1a1a', wordWrap: { width: 420 },
  }).setOrigin(0, 0.5);
  const avatar = scene.add.text(0, 0, '🤖', { fontSize: '20px' }).setOrigin(0.5);
  const w = label.width + 56;
  const h = Math.max(36, label.height + 16);
  const bubble = scene.add.graphics();
  bubble.fillStyle(0x000000, 0.35).fillRoundedRect(-w / 2 + 3, -h / 2 + 3, w, h, 10); // shadow
  bubble.fillStyle(0xffffff, 0.96).fillRoundedRect(-w / 2, -h / 2, w, h, 10);
  bubble.lineStyle(2, 0xffd700).strokeRoundedRect(-w / 2, -h / 2, w, h, 10);
  bubble.fillStyle(0xe8ecf4).fillCircle(-w / 2 + 22, 0, 14);
  avatar.setPosition(-w / 2 + 22, 0);
  label.setPosition(-w / 2 + 44, 0);
  return scene.add.container(MAP_WIDTH / 2, 30, [bubble, avatar, label]).setDepth(TOAST_DEPTH);
}

// One toast at a time per scene (a new one replaces the old). Exported so others can reuse it
// (C11: warrant feedback). Call it from pinned UI code, or wrap it in pinNew.
export function showToast(scene, text) {
  const old = scene.uiToast;
  if (old) {
    scene.tweens.killTweensOf(old);
    old.destroy();
  }
  const t = makeToast(scene, text).setAlpha(0).setY(14);
  scene.uiToast = t;
  scene.tweens.add({ targets: t, alpha: 1, y: 30, duration: 150 });
  scene.tweens.add({
    targets: t, alpha: 0, y: 18, delay: TOAST_MS, duration: 250,
    onComplete: () => { t.destroy(); if (scene.uiToast === t) scene.uiToast = null; },
  });
}

export function createCheatInput(scene) {
  let buffer = '';

  scene.input.keyboard.on('keydown', (event) => {
    // Only during play: not before "Click to start", not after game over.
    if (!scene.started || scene.gameState.over || event.repeat) return;
    const result = pushKey(buffer, event.key);
    buffer = result.buffer;
    if (!result.cheatId) return;
    // `commit` may be refused (during a wave): overlays.js shows its reply only when the checkpoint is
    // saved, and needs to know the checkpoint came from the cheat while D handles it.
    scene.cheatFiring = result.cheatId;
    scene.events.emit('cheat-activated', result.cheatId);
    scene.cheatFiring = null;
    playSfx('cheat');
    if (result.cheatId !== 'commit') showToast(scene, replyFor(result.cheatId));
  });

  // The self-driving car hits the bell.
  scene.events.on('mercedes-crash', ({ x, y }) => {
    scene.cameras.main.shake(400, 0.025);
    playSfx('crash');
    for (let i = 0; i < 14; i++) {
      const angle = Math.random() * Math.PI * 2;
      const r = 10 + Math.random() * 26;
      const puff = inWorld(scene.add.circle(x, y, 5 + Math.random() * 6, SMOKE[i % SMOKE.length], 0.85).setDepth(900));
      scene.tweens.add({
        targets: puff,
        x: x + Math.cos(angle) * r,
        y: y + Math.sin(angle) * r - 18,
        scale: 2.2,
        alpha: 0,
        duration: 700 + Math.random() * 500,
        onComplete: () => puff.destroy(),
      });
    }
  });
}
