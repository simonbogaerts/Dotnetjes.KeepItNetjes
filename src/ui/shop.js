// Owner: C — shop panel right of the map (phase 3): HIRE people, ABILITIES (global, aimed) + Sell for
// the selected person, Next wave (one button for waves 1–4, then NORMAL / ELITE), speed, and Give up.
// Talks to the rest of the game only via events:
// emits 'shop-select', 'ability-select', 'sell-request', 'next-wave' ({ elite }), 'speed-toggle', 'give-up',
// 'checkpoint-set'.
import { TOWERS, ABILITIES, ELITE, META, CHECKPOINT, MAP_WIDTH, SHOP_WIDTH, GAME_HEIGHT, COLORS } from '../config.js';
import { hirePrice } from '../meta/progress.js';
import { makeSprite } from '../assets.js';
import { HUD_HEIGHT } from './hud.js';
import { buttonState, waveButtons, abilityButtonState, armGiveUp, checkpointButton, GIVE_UP_CONFIRM_MS } from './shopState.js';
import { sellButtonState } from './hudText.js';
import { goldBonus } from '../world/waves.js';
import { personTooltip } from './tooltipText.js';

const PAD = 8;
const INNER_W = SHOP_WIDTH - 2 * PAD - 2; // minus the 2 px gold edge
const LEFT = MAP_WIDTH + 2 + PAD;
const CENTER = LEFT + INNER_W / 2;
const ROW_H = 30; // person rows (HIRE + SUPPORT must fit with everything else in 512 px)
const GAP = 4;
const FONT = { fontFamily: 'monospace', color: COLORS.text };
const ABILITY_ICONS = { sword: '🗡️', wine: '🍷', coffee: '☕' };
const ABILITY_KEYS = { sword: '1', wine: '2', coffee: '3' };

function header(scene, y, text) {
  scene.add.text(LEFT, y, text, { ...FONT, fontSize: '11px', color: '#ffd700' });
}

// Hover box left of the panel (over the map). One per shop; pinned and lifted to UI depth by GameScene's pinNew.
const TIP_W = 216;
const TIP_PAD = 8;
function createTooltip(scene) {
  const bg = scene.add.rectangle(0, 0, TIP_W, 10, COLORS.uiBar, 0.95).setOrigin(0).setStrokeStyle(1, COLORS.uiAccent);
  const title = scene.add.text(TIP_PAD, TIP_PAD, '', { ...FONT, fontSize: '12px', color: '#ffd700' });
  const body = scene.add.text(TIP_PAD, 0, '', { ...FONT, fontSize: '11px', wordWrap: { width: TIP_W - 2 * TIP_PAD }, lineSpacing: 2 });
  // Above the other pinned UI (1500), below the perk picker (1980) and the overlays.
  const box = scene.add.container(0, 0, [bg, title, body]).setDepth(1501).setVisible(false);
  return {
    // `btn` = the hovered button: the box's right edge sits 6 px left of the panel, top level with the button.
    show({ title: t, lines }, btn) {
      title.setText(t);
      body.setText(lines.join('\n')).setY(TIP_PAD + title.height + 4);
      const h = body.y + body.height + TIP_PAD;
      bg.setSize(TIP_W, h);
      const top = Math.max(0, Math.min(btn.y - btn.h / 2, GAME_HEIGHT - 6 - h));
      box.setPosition(MAP_WIDTH - 6 - TIP_W, top).setVisible(true);
    },
    hide() { box.setVisible(false); },
  };
}

// Clickable button. `layout: 'row'` = icon left, title + label right; otherwise centred.
// Optional `tooltip: () => ({ title, lines })` + `tip` (createTooltip): shown while hovered, text built on hover.
function makeButton(scene, x, y, w, h, { icon, iconColor, title, layout, onClick, hint, titleSize = '12px', tooltip, tip }) {
  const bg = scene.add.rectangle(x, y, w, h, COLORS.button).setStrokeStyle(1, COLORS.buttonEdge);
  const parts = [bg];
  let label;
  let titleText = null;
  if (layout === 'row') {
    const left = x - w / 2;
    parts.push(makeSprite(scene, icon, left + 22, y, iconColor, Math.min(32, h - 2))); // icon fits the row
    parts.push(scene.add.text(left + 44, y - 13, title, { ...FONT, fontSize: '12px' }));
    label = scene.add.text(left + 44, y + 1, '', { ...FONT, fontSize: '12px' });
  } else {
    if (icon) parts.push(makeSprite(scene, icon, x, y - 7, iconColor, 24));
    if (title) {
      titleText = scene.add.text(x, h > 30 ? y - 7 : y, title, { ...FONT, fontSize: titleSize }).setOrigin(0.5); // short buttons: title centred
      parts.push(titleText);
    }
    label = scene.add.text(x, y + (h > 30 ? 10 : 0), '', { ...FONT, fontSize: '11px' }).setOrigin(0.5);
  }
  parts.push(label);

  const btn = { enabled: true, label, hintText: null, bg, x, y, w, h };
  bg.setInteractive({ useHandCursor: true })
    .on('pointerover', () => {
      bg.setStrokeStyle(2, COLORS.uiAccent);
      hint(btn.hintText);
      if (tooltip) tip.show(tooltip(), btn);
    })
    .on('pointerout', () => { bg.setStrokeStyle(1, COLORS.buttonEdge); hint(null); tip?.hide(); })
    .on('pointerdown', () => btn.enabled && onClick());

  btn.setVisible = (visible) => parts.forEach((p) => p.setVisible(visible));
  btn.setTitle = (text) => titleText?.setText(text);

  btn.set = (enabled, text, hintText, color) => {
    btn.enabled = enabled;
    btn.hintText = hintText;
    label.setText(text);
    parts.forEach((p) => p.setAlpha(enabled ? 1 : 0.45));
    label.setAlpha(1).setColor(color ?? (enabled ? '#ffd700' : '#aaaaaa'));
  };
  return btn;
}

export function createShop(scene) {
  const { gameState } = scene;
  let selected = null; // tower from 'tower-selected'
  let giveUpArmedAt = null;

  // Hint line at the bottom of the panel: what the hovered button does / why it is greyed out.
  const hintText = scene.add
    .text(CENTER, GAME_HEIGHT - 4, '', { ...FONT, fontSize: '11px', color: '#dddddd', align: 'center', wordWrap: { width: INNER_W } })
    .setOrigin(0.5, 1);
  const hint = (text) => hintText.setText(text ?? '');

  // ── People (hover: what they do + their current stats) ──
  const tip = createTooltip(scene);
  ['wave-changed', 'perk-offer', 'game-over'].forEach((e) => scene.events.on(e, () => tip.hide()));
  let y = HUD_HEIGHT + 6;
  const personRow = ([key, def]) => {
    const btn = makeButton(scene, CENTER, y + ROW_H / 2, INNER_W, ROW_H, {
      layout: 'row', icon: key, iconColor: def.color, title: def.name, hint,
      tooltip: () => personTooltip(key, gameState), tip,
      onClick: () => scene.events.emit('shop-select', key),
    });
    y += ROW_H + GAP;
    return { key, def, btn };
  };
  // HIRE = people who fight or buff; SUPPORT = people with `support: true` (Light) below them.
  header(scene, y, 'HIRE');
  y += 16;
  const people = Object.entries(TOWERS).filter(([, def]) => !def.support).map(personRow);
  y += 4;
  header(scene, y, 'SUPPORT');
  y += 16;
  people.push(...Object.entries(TOWERS).filter(([, def]) => def.support).map(personRow));

  // ── Abilities (global, aimed; unlocked in the office) + Sell for the selected person ──
  y += 6;
  header(scene, y, 'ABILITIES · SELL');
  y += 16;
  const cellW = (INNER_W - 3 * GAP) / 4;
  const cellX = (i) => LEFT + cellW / 2 + i * (cellW + GAP);
  const abilities = Object.keys(ABILITIES).map((id, i) => {
    const btn = makeButton(scene, cellX(i), y + 22, cellW, 44, {
      title: ABILITY_ICONS[id], titleSize: '16px', hint,
      onClick: () => scene.events.emit('ability-select', id),
    });
    // Cooldown sweep: a dark cover that shrinks from the top as the ability recharges.
    const sweep = scene.add.rectangle(btn.x, y, cellW, 44, 0x000000, 0.55).setOrigin(0.5, 0).setScale(1, 0);
    return { id, btn, sweep };
  });
  const sell = makeButton(scene, cellX(3), y + 22, cellW, 44, {
    title: 'SELL', titleSize: '10px', hint,
    onClick: () => scene.events.emit('sell-request'),
  });
  y += 44 + 8;

  // ── Next wave (single, or NORMAL / ELITE from wave 5) + speed ──
  const speedW = 40;
  const waveW = INNER_W - speedW - GAP;
  const next = makeButton(scene, LEFT + waveW / 2, y + 20, waveW, 40, {
    title: 'NEXT WAVE ▶', hint, onClick: () => scene.events.emit('next-wave', { elite: false }),
  });
  const halfW = (waveW - GAP) / 2;
  const normal = makeButton(scene, LEFT + halfW / 2, y + 20, halfW, 40, {
    title: 'NORMAL ▶', titleSize: '11px', hint, onClick: () => scene.events.emit('next-wave', { elite: false }),
  });
  const elite = makeButton(scene, LEFT + halfW + GAP + halfW / 2, y + 20, halfW, 40, {
    title: 'ELITE ☠', titleSize: '11px', hint, onClick: () => scene.events.emit('next-wave', { elite: true }),
  });
  const speed = makeButton(scene, LEFT + waveW + GAP + speedW / 2, y + 20, speedW, 40, {
    title: '1×', hint, onClick: () => scene.events.emit('speed-toggle'),
  });
  speed.set(true, '', 'Game speed: 1× → 2× → 3× → 4× → 1×');
  scene.events.on('speed-changed', (s) => speed.setTitle(`${s}×`));
  y += 40 + 6;

  // ── Checkpoint (📍, left) + Give up (right) share the last row ──
  const rowW = (INNER_W - GAP) / 2;
  const checkpoint = makeButton(scene, LEFT + rowW / 2, y + 11, rowW, 22, {
    title: `📍 €${CHECKPOINT.price}`, titleSize: '11px', hint,
    onClick: () => scene.events.emit('checkpoint-set'),
  });

  // ── Give up: two clicks within 3 s (needed because `achieve agi` makes a run unlosable) ──
  const giveUp = makeButton(scene, LEFT + rowW + GAP + rowW / 2, y + 11, rowW, 22, {
    title: 'Give up', titleSize: '11px', hint,
    onClick: () => {
      const now = scene.time.now;
      if (armGiveUp(giveUpArmedAt, now) === 'confirm') {
        giveUpArmedAt = null;
        scene.events.emit('give-up');
        return;
      }
      giveUpArmedAt = now;
      refresh();
      scene.time.delayedCall(GIVE_UP_CONFIRM_MS, refresh);
    },
  });

  // Abilities change every frame (cooldowns), so they refresh on a short timer.
  function refreshAbilities() {
    const open = !gameState.over;
    for (const { id, btn, sweep } of abilities) {
      const { name, price } = ABILITIES[id];
      const s = abilityButtonState(id, gameState, scene.gameTime ?? 0);
      const why = {
        locked: `${name} is locked — unlock it in the office for ${ABILITIES[id].unlock} 🎫`,
        cooldown: `${name} is recharging (${s.label})`,
        money: `${name}: not enough budget (${s.label})`,
        // Office darkness: abilities only hit monsters in the light.
        ready: scene.map?.dark
          ? `${name} ${s.label}: only hits monsters in the light. Click, then the map (key ${ABILITY_KEYS[id]})`
          : `${name} ${s.label}: click, then click the map (key ${ABILITY_KEYS[id]}). Esc cancels`,
      }[s.state];
      btn.set(s.state === 'ready' && open, s.state === 'locked' ? `🔒${s.label}` : s.label, why);
      sweep.setScale(1, s.cooldownLeft);
      void price;
    }
  }

  function refresh() {
    const open = !gameState.over;
    for (const { key, def, btn } of people) {
      const state = buttonState(key, gameState);
      const label = state === 'limit-reached' ? 'SOLD OUT'
        : state === 'locked' ? `🔒 ${META.unlocks[key].cost}🎫` : `€${hirePrice(key, gameState.progress)}`;
      const why = {
        'limit-reached': 'Only one allowed', 'too-expensive': 'Not enough budget', locked: 'unlock in the office',
      }[state];
      btn.set(state === 'available' && open, label, why ? `${def.name}: ${why}` : `Place a ${def.name} on the floor`);
    }

    const sellState = sellButtonState(selected, gameState);
    sell.setVisible(sellState.visible);
    sell.set(sellState.visible && sellState.enabled, sellState.label.replace('Sell ', ''),
      sellState.enabled ? `${sellState.label}: get 25% of what you paid back` : 'Selling only works between waves');

    const { mode, enabled } = waveButtons(gameState);
    const n = gameState.wave + 1;
    const locked = gameState.over ? null
      : gameState.perkPending ? 'Pick a perk first'
        : gameState.waveActive ? 'Wave running…' : null;
    next.setVisible(mode === 'single');
    normal.setVisible(mode === 'choice');
    elite.setVisible(mode === 'choice');
    next.set(enabled, enabled ? '' : (gameState.waveActive ? 'wave running…' : ''), locked ?? `Start wave ${n}`);
    normal.set(enabled, `+€${goldBonus(n)}`, locked ?? `Normal wave ${n}: +€${goldBonus(n)} when cleared`);
    elite.set(enabled, `+${ELITE.warrantsBonus} 🎫`, locked
      ?? `Elite wave ${n}: double HP, traits, no gold — +${ELITE.warrantsBonus} extra 🎫 warrants`);

    const cp = checkpointButton(gameState);
    checkpoint.set(cp.enabled, '', {
      wave: 'Checkpoint: only between waves',
      perk: 'Checkpoint: pick a perk first',
      over: '',
      money: `Checkpoint: not enough budget (€${CHECKPOINT.price})`,
    }[cp.reason] ?? `Checkpoint €${CHECKPOINT.price}: if you lose, continue from wave ${gameState.wave}`);

    const armed = giveUpArmedAt !== null && scene.time.now - giveUpArmedAt < GIVE_UP_CONFIRM_MS;
    giveUp.setTitle(armed ? 'Sure?' : 'Give up'); // short: the longer text ran out of the button
    giveUp.set(open, '', armed ? 'Click again within 3 s to end this run' : 'End this run (warrants already earned are kept)',
      armed ? '#ff7777' : undefined);
    refreshAbilities();
  }

  scene.events.on('tower-selected', (tower) => { selected = tower; refresh(); });
  // A and D set gameState (waveActive, perkPending) before emitting these, so refresh reads new values.
  ['wave-changed', 'wave-cleared', 'money-changed', 'tower-placed', 'tower-sold', 'perks-changed',
    'game-over', 'checkpoint-saved'].forEach((e) => scene.events.on(e, refresh));
  scene.time.addEvent({ delay: 100, loop: true, callback: refreshAbilities });
  refresh();
}
