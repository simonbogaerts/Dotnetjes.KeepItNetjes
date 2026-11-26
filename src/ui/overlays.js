// Owner: C — the end-of-run summary (phase 3): a run always ends by losing or giving up; "Back to the
// office" opens the between-runs hub with this run's summary, "Restart" replays straight away.
// The click-to-start (audio unlock) lives in the hub now, so a run starts playing immediately.
// Also creates the perk picker and the warrant toast (C11).
import { GAME_WIDTH, GAME_HEIGHT, MAP_WIDTH, COLORS } from '../config.js';
import { endTexts } from './endTexts.js';
import { formatMoney } from './hudText.js';
import { createPerkPicker } from './perkPicker.js';
import { warrantToastText } from './perkText.js';
import { showToast } from './cheatInput.js';
import { savedToasts, refusedToast, CONTINUE_LABEL } from './checkpointText.js';
import { loadCheckpoint, clearCheckpoint } from '../meta/checkpoint.js';
import { browserStorage } from '../world/bestWave.js';

const TOAST_GAP_MS = 1400; // the next toast of a row replaces the previous one after this

const DEPTH = 2000; // above everything, including placement ghosts
const FONT = { fontFamily: 'monospace', color: '#ffffff', align: 'center' };

// Dark panel with a gold edge in the middle of the map. Returns the parts so callers can add to them.
function panel(scene, w, h, dim) {
  const cx = MAP_WIDTH / 2;
  const cy = GAME_HEIGHT / 2;
  // Full-screen and interactive: clicks can't reach the map or shop underneath.
  const shade = scene.add.rectangle(0, 0, GAME_WIDTH, GAME_HEIGHT, 0x000000, dim).setOrigin(0).setInteractive()
    .on('pointerdown', (pointer, x, y, event) => event?.stopPropagation?.());
  const box = scene.add.rectangle(cx, cy, w, h, 0x1a0f0a, 0.92).setStrokeStyle(3, COLORS.uiAccent);
  return { cx, cy, parts: [shade, box] };
}

// A gold-edged button (rectangle + label) that fires on pointerup, so the click that pressed it
// can't also reach the map or shop after the overlay is gone.
function overlayButton(scene, x, y, w, text, onClick) {
  const rect = scene.add.rectangle(x, y, w, 40, COLORS.button).setStrokeStyle(2, COLORS.uiAccent);
  const label = scene.add.text(x, y, text, { ...FONT, fontSize: '16px', color: '#ffd700' }).setOrigin(0.5);
  rect.setInteractive({ useHandCursor: true })
    .on('pointerover', () => rect.setFillStyle(COLORS.buttonEdge))
    .on('pointerout', () => rect.setFillStyle(COLORS.button))
    .on('pointerup', onClick);
  return [rect, label];
}

// payload = game-over { wave, mapName, kills, warrantsEarned, cheated, checkpoint: { wave } | null }.
function showEnd(scene, payload) {
  const { gameState } = scene;
  const bestWave = gameState.progress?.bestWave ?? gameState.bestWave ?? 0;
  const { title, lines } = endTexts(payload, bestWave);
  const statLines = [
    `Wave reached     ${payload.wave} ∞`,
    `Monsters stopped ${payload.kills}`,
    `People hired     ${gameState.towers.length}`,
    `Budget left      ${formatMoney(gameState.money)}`,
  ].join('\n');

  // Title 62 + info lines + stats 106 + buttons 34 (+ 48 for Continue) + note ~23.
  const h = 225 + lines.length * 18 + 12 + (payload.checkpoint ? 48 : 0);
  const { cx, cy, parts } = panel(scene, 480, h, 0.6);
  let y = cy - h / 2 + 30;
  parts.push(scene.add.text(cx, y, title, { ...FONT, fontSize: '22px', color: '#ff7777' }).setOrigin(0.5));
  y += 32;
  parts.push(scene.add.text(cx, y, lines.join('\n'), { ...FONT, fontSize: '14px', color: '#ffd700', lineSpacing: 4 }).setOrigin(0.5, 0));
  y += lines.length * 18 + 12;
  parts.push(scene.add.text(cx, y, statLines, { ...FONT, fontSize: '14px', align: 'left', lineSpacing: 6 }).setOrigin(0.5, 0));
  y += 4 * 20 + 26;

  // Continue: back at the checkpoint (A restores it and deletes it). Only when one is saved.
  if (payload.checkpoint) {
    const goOn = () => {
      const saved = loadCheckpoint(browserStorage(), scene.map);
      scene.scene.restart(saved ? { checkpoint: saved } : { mapId: gameState.mapId });
    };
    parts.push(...overlayButton(scene, cx, y, 300, CONTINUE_LABEL(payload.checkpoint.wave), goOn));
    y += 48;
  }
  // Back to the office: spend the warrants this run earned (D's hub shows this summary).
  const office = () => scene.scene.start('HubScene', { summary: payload });
  // New run: straight into a fresh run on the same map, skipping the hub. Drops the checkpoint.
  const newRun = () => {
    clearCheckpoint(browserStorage());
    scene.scene.restart({ mapId: gameState.mapId });
  };
  parts.push(...overlayButton(scene, cx - 110, y, 210, '🏢 Back to the office', office));
  parts.push(...overlayButton(scene, cx + 110, y, 190, '↻ New run', newRun));
  y += 34;
  parts.push(scene.add.text(cx, y, `${payload.mapName} · every run starts with €300 and 10 lives`, { ...FONT, fontSize: '12px', color: '#aaaaaa' }).setOrigin(0.5));

  scene.add.container(0, 0, parts).setDepth(DEPTH);
}

export function createOverlays(scene) {
  scene.events.on('game-over', (payload) => showEnd(scene, payload));

  // Phase 3 (C11): pick-1-of-3 perk after every wave, and a toast for warrants earned.
  createPerkPicker(scene);
  scene.events.on('warrants-earned', (amount, total) => showToast(scene, warrantToastText(amount, total)));

  // Checkpoints: saved (button, or the `commit` cheat: its AI reply first), or refused.
  scene.events.on('checkpoint-saved', (wave) => {
    savedToasts(wave, scene.cheatFiring === 'commit').forEach((text, i) => {
      if (i === 0) showToast(scene, text);
      else scene.time.delayedCall(i * TOAST_GAP_MS, () => showToast(scene, text));
    });
  });
  scene.events.on('checkpoint-refused', (reason) => {
    const text = refusedToast(reason);
    if (text) showToast(scene, text);
  });

  // No click-to-start inside a run any more (it's in the hub): cheat codes work from the first frame.
  scene.started = true;
}
