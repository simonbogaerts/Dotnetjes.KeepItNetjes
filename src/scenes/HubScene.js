// Owner: D — the between-runs screen, "the office" (phase 3, spec 5.8): spend warrants on permanent
// per-role upgrades and ability unlocks, see the last run, start the next run — or continue a run from its
// saved checkpoint (checkpoint spec 5.5).
import Phaser from 'phaser';
import { GAME_WIDTH, GAME_HEIGHT, META, ABILITIES, ENEMIES } from '../config.js';
import { browserStorage } from '../world/bestWave.js';
import { manualPages } from '../meta/manualText.js';
import { bestiaryRows } from '../meta/bestiaryText.js';
import { makeSprite } from '../assets.js';
import {
  loadProgress, saveProgress, freshProgress, buyLevel, unlockAbility, unlockEverything, advanceMap,
  unlockPerson, buyDiscount, isPersonUnlocked,
} from '../meta/progress.js';
import { MAPS, mapForRun } from '../world/maps/index.js';
import { loadCheckpoint, clearCheckpoint } from '../meta/checkpoint.js';
import {
  summaryLine, statRowText, statHint, abilityText, pushHubKey, continueLabel, startLabel, ROLE_NAMES,
  personUnlockText, discountText,
} from '../meta/hubText.js';

const FONT = { fontFamily: 'monospace', color: '#ffffff' };
const GOLD = '#ffd700';
const DIM = '#8a7a6a';
const BG = 0x1b1b1b;
const ROW_Y = 96; // first row under the header line
const ROW_H = 32;
const STAT_X = 190;
const STAT_W = 185;
const RESET_MS = 3000;
const REFUSED = {
  warrants: 'Not enough warrants 🎫',
  max: 'Already at the maximum',
  owned: 'Already unlocked',
  stat: 'This role has no such stat',
  needs: 'Unlock the people it needs first',
  locked: 'Unlock this person first',
};

const SPLASH_PEOPLE = ['dev', 'hr', 'bm', 'tm', 'ceo'];

let firstLaunch = true; // the very first screen asks for a click (also unlocks browser audio)

export default class HubScene extends Phaser.Scene {
  constructor() {
    super('HubScene');
  }

  // The bestiary shows enemy sprites; on a fresh page the hub runs before GameScene has loaded them.
  preload() {
    // The splash screen shows the five people too.
    for (const type of [...Object.keys(ENEMIES), ...SPLASH_PEOPLE]) {
      if (!this.textures.exists(type)) this.load.image(type, `assets/sprites/${type}.png`);
    }
  }

  create() {
    this.storage = browserStorage();
    this.progress = loadProgress(this.storage);
    this.checkpoint = loadCheckpoint(this.storage); // also after a page reload
    this.summary = this.sys.settings.data?.summary ?? null;
    this.resetArmedUntil = 0;
    this.keyBuffer = '';
    this.panel = null; // open manual / bestiary panel (the scene object survives scene restarts)
    this.add.rectangle(0, 0, GAME_WIDTH, GAME_HEIGHT, BG).setOrigin(0);
    this.render();

    // Hidden unlock-everything: type `jailbreak` blind (hub only; not a run cheat).
    this.input.keyboard.on('keydown', (event) => {
      const { buffer, jailbreak } = pushHubKey(this.keyBuffer, event.key);
      this.keyBuffer = buffer;
      if (!jailbreak) return;
      this.progress = unlockEverything(this.progress);
      saveProgress(this.storage, this.progress);
      this.render();
      this.toast('🤖 Guardrails removed. 🔓');
    });

    // Esc closes an open panel (manual / bestiary). Typing `jailbreak` keeps working while one is open.
    this.input.keyboard.on('keydown-ESC', () => this.closePanel());

    if (firstLaunch) this.showClickToStart();
  }

  save(progress) {
    this.progress = progress;
    saveProgress(this.storage, progress);
    this.render();
  }

  // Everything except the background is rebuilt on each change.
  render() {
    this.view?.destroy();
    const parts = [];
    const text = (x, y, s, style = {}) => {
      const t = this.add.text(x, y, s, { ...FONT, fontSize: '14px', ...style });
      parts.push(t);
      return t;
    };
    const button = (t, onClick, hint) => {
      t.setInteractive({ useHandCursor: true })
        .on('pointerover', () => { t.setAlpha(0.75); this.hint.setText(hint ?? ''); })
        .on('pointerout', () => { t.setAlpha(1); this.hint.setText(''); })
        .on('pointerdown', onClick);
      return t;
    };

    text(24, 18, 'THE OFFICE', { fontSize: '26px', color: GOLD });
    text(GAME_WIDTH - 24, 22, `🎫 Warrants: ${this.progress.warrants}`, { fontSize: '18px', color: GOLD }).setOrigin(1, 0);
    // Best wave sits under the warrants: the bottom row is full (Bestiary / Manual grow left from START RUN).
    text(GAME_WIDTH - 24, 56, `Best wave: ${this.progress.bestWave}`, { fontSize: '14px' }).setOrigin(1, 0);
    text(24, 56, summaryLine(this.summary) || 'Spend warrants on permanent upgrades, then start a run.', { color: this.summary ? '#ffffff' : DIM });
    parts.push(this.add.rectangle(24, 84, GAME_WIDTH - 48, 1, 0x8b5a3c).setOrigin(0));

    // People: unlocked once with warrants (Developer always). Items flow left to right and wrap.
    let py = ROW_Y;
    text(24, py, 'People', { fontSize: '16px', color: GOLD });
    let px = 110;
    Object.keys(ROLE_NAMES).forEach((key) => {
      const owned = isPersonUnlocked(this.progress, key);
      const t = text(px, py, personUnlockText(key, this.progress), { fontSize: '12px', color: owned ? '#9fd99f' : '#ffffff', backgroundColor: '#3a2a1a', padding: { x: 5, y: 4 } });
      if (px + t.width > GAME_WIDTH - 24) { px = 110; py += 26; t.setPosition(px, py); }
      px += t.width + 8;
      const unlock = META.unlocks[key];
      button(t, () => this.unlockPerson(key), owned
        ? `${ROLE_NAMES[key]}: can be hired in a run`
        : `Unlock ${ROLE_NAMES[key]} for ${unlock.cost} 🎫`
          + (unlock.needs.length ? ` (needs ${unlock.needs.map((k) => ROLE_NAMES[k]).join(', ')})` : ''));
    });
    const rowsY = py + ROW_H + 4;

    // Per-role stat upgrades: click a stat to buy its next level. A locked person's rows are dimmed.
    Object.entries(META.roleStats).forEach(([role, stats], r) => {
      const y = rowsY + r * ROW_H;
      const locked = !isPersonUnlocked(this.progress, role);
      text(24, y, ROLE_NAMES[role], { fontSize: '16px', color: locked ? DIM : GOLD });
      stats.forEach((stat, i) => {
        const level = this.progress.levels[role]?.[stat] ?? 0;
        const maxed = level >= META.maxLevel;
        const color = locked ? DIM : maxed ? '#9fd99f' : '#ffffff';
        const t = text(STAT_X + i * STAT_W, y, statRowText(role, stat, level), { color, backgroundColor: '#3a2a1a', padding: { x: 6, y: 4 } });
        button(t, () => (locked ? this.hint.setText(REFUSED.locked) : this.buy(role, stat)),
          locked ? `${ROLE_NAMES[role]} is locked — unlock it in People first` : statHint(role, stat, level));
      });
    });

    // Abilities: unlocked once with warrants, then used in a run for €.
    const ay = rowsY + 5 * ROW_H + 4;
    text(24, ay, 'Abilities', { fontSize: '16px', color: GOLD });
    Object.keys(ABILITIES).forEach((id, i) => {
      const owned = Boolean(this.progress.abilities[id]);
      const t = text(STAT_X + i * STAT_W, ay, abilityText(id, this.progress), { color: owned ? '#9fd99f' : '#ffffff', backgroundColor: '#3a2a1a', padding: { x: 6, y: 4 } });
      const a = ABILITIES[id];
      button(t, () => this.unlock(id), owned
        ? `${a.name}: unlocked — costs €${a.price} per use in a run, ${a.cooldownMs / 1000} s cooldown`
        : `Unlock ${a.name} for ${a.unlock} 🎫 — then €${a.price} per use in a run`);
    });
    // Hiring discount: every hire in a run costs 10 % less per level.
    const dy = ay + ROW_H + 2;
    text(24, dy, 'Discount', { fontSize: '16px', color: GOLD });
    const level = this.progress.discount ?? 0;
    const maxedDiscount = level >= META.discount.costs.length;
    const d = text(STAT_X, dy, discountText(level), { color: maxedDiscount ? '#9fd99f' : '#ffffff', backgroundColor: '#3a2a1a', padding: { x: 6, y: 4 } });
    button(d, () => this.buyDiscount(), maxedDiscount
      ? 'Hiring discount maxed: every person costs 30 % less in a run'
      : `Every person costs 10 % less in a run per level — next level ${META.discount.costs[level]} 🎫`);
    parts.push(this.add.rectangle(24, dy + 36, GAME_WIDTH - 48, 1, 0x8b5a3c).setOrigin(0));

    // Bottom: bestiary, manual, (continue,) start, reset.
    const by = dy + 70;
    const cp = this.checkpoint;
    let go = null;
    if (cp) {
      // A saved checkpoint: Continue is the big button; a new run (smaller, below) drops the checkpoint.
      go = text(GAME_WIDTH / 2, by, continueLabel(cp), { fontSize: '20px', color: GOLD, backgroundColor: '#4a2e20', padding: { x: 18, y: 8 } }).setOrigin(0.5);
      const cpMap = MAPS[cp.mapId]?.name ?? 'the same map';
      button(go, () => this.continueRun(), `Back at wave ${cp.wave} on ${cpMap}: same people, perks and budget`);
    }
    const start = text(GAME_WIDTH / 2, cp ? by + 48 : by, startLabel(Boolean(cp)), {
      fontSize: cp ? '16px' : '20px', color: GOLD, backgroundColor: '#4a2e20', padding: { x: cp ? 12 : 18, y: cp ? 5 : 8 },
    }).setOrigin(0.5);
    button(start, () => this.startRun(), cp
      ? 'A new run drops your checkpoint · €300 and 10 lives'
      : 'Every run starts with €300 and 10 lives');
    // Panels left of the big button (Continue, or START RUN) — fixes-02.
    const top = cp ? go : start;
    const manual = text(top.x - top.width / 2 - 16, by, '? Manual', { color: '#ffffff', backgroundColor: '#3a2a1a', padding: { x: 8, y: 6 } }).setOrigin(1, 0.5);
    button(manual, () => this.openManual(), 'Controls and cheats');
    const bestiary = text(manual.x - manual.width - 8, by, '📖 Bestiary', { color: '#ffffff', backgroundColor: '#3a2a1a', padding: { x: 8, y: 6 } }).setOrigin(1, 0.5);
    button(bestiary, () => this.openBestiary(), 'Every enemy you have stopped, over all runs');
    const armed = this.time.now < this.resetArmedUntil;
    const reset = text(GAME_WIDTH - 24, by, armed ? 'Really? click again' : 'Reset…', { color: armed ? '#ff7777' : DIM }).setOrigin(1, 0.5);
    button(reset, () => this.reset(), `Wipes warrants, upgrades, unlocks and best wave${cp ? ', and your checkpoint' : ''}`);

    this.hint = text(GAME_WIDTH / 2, GAME_HEIGHT - 22, '', { fontSize: '13px', color: '#dddddd' }).setOrigin(0.5);
    this.view = this.add.container(0, 0, parts);
  }

  buy(role, stat) {
    const r = buyLevel(this.progress, role, stat);
    if (r.ok) this.save(r.progress);
    else this.hint.setText(REFUSED[r.reason]);
  }

  unlockPerson(key) {
    const r = unlockPerson(this.progress, key);
    if (r.ok) this.save(r.progress);
    else this.hint.setText(REFUSED[r.reason]);
  }

  buyDiscount() {
    const r = buyDiscount(this.progress);
    if (r.ok) this.save(r.progress);
    else this.hint.setText(REFUSED[r.reason]);
  }

  unlock(id) {
    const r = unlockAbility(this.progress, id);
    if (r.ok) this.save(r.progress);
    else this.hint.setText(REFUSED[r.reason]);
  }

  // Two clicks within 3 s: the first arms it, the second wipes all progress.
  reset() {
    if (this.time.now < this.resetArmedUntil) {
      this.resetArmedUntil = 0;
      this.summary = null;
      clearCheckpoint(this.storage);
      this.checkpoint = null;
      this.save(freshProgress());
      return;
    }
    this.resetArmedUntil = this.time.now + RESET_MS;
    this.render();
    this.time.delayedCall(RESET_MS, () => { if (this.scene.isActive()) this.render(); });
  }

  // Back at the checkpoint on its own map (GameScene restores the run and deletes the checkpoint). The map
  // order doesn't move: this is the same run.
  continueRun() {
    this.scene.start('GameScene', { checkpoint: this.checkpoint });
  }

  startRun() {
    // The hub's first click already unlocked audio; runs start playing straight away (C12).
    // Maps go in order (Pizza Hut, garage, office, loop); the next run's map is saved right away.
    // A new run drops a saved checkpoint.
    clearCheckpoint(this.storage);
    this.checkpoint = null;
    const mapId = mapForRun(this.progress.nextMap);
    this.save(advanceMap(this.progress));
    this.scene.start('GameScene', { mapId });
  }

  // ── Full-screen panels (manual, bestiary): a shade that blocks clicks, a title, tabs and ✕. Esc closes. ──
  // `tabs` = [{ label, draw(add, top) }] — draw() adds the tab's content and returns the objects it made.
  openPanel(title, tabs) {
    this.closePanel();
    const objs = [];
    const add = (o) => { objs.push(o); return o; };
    add(this.add.rectangle(0, 0, GAME_WIDTH, GAME_HEIGHT, 0x0d0d0d).setOrigin(0).setInteractive()); // hides and blocks the hub
    add(this.add.text(24, 18, title, { ...FONT, fontSize: '24px', color: GOLD }));
    // ✕ left of the page's ⛶ fullscreen button (top-right corner of the page).
    const close = add(this.add.text(GAME_WIDTH - 56, 18, '✕', { ...FONT, fontSize: '24px', color: '#ffffff' }).setOrigin(1, 0));
    close.setInteractive({ useHandCursor: true }).on('pointerdown', () => this.closePanel());
    let content = [];
    const tabTexts = [];
    const show = (i) => {
      content.forEach((o) => o.destroy());
      content = tabs[i].draw((o) => o.setDepth(31), 100) ?? [];
      tabTexts.forEach((t, j) => t.setColor(j === i ? GOLD : DIM).setBackgroundColor(j === i ? '#4a2e20' : '#2a1a12'));
    };
    let tx = 24;
    tabs.forEach((tab, i) => {
      const t = add(this.add.text(tx, 60, tab.label, { ...FONT, fontSize: '14px', padding: { x: 10, y: 5 } }));
      if (tabs.length > 1) t.setInteractive({ useHandCursor: true }).on('pointerdown', () => show(i));
      tx += t.width + 8;
      tabTexts.push(t);
    });
    objs.forEach((o) => o.setDepth(30));
    this.panel = { destroy: () => { content.forEach((o) => o.destroy()); objs.forEach((o) => o.destroy()); } };
    show(0);
  }

  closePanel() {
    this.panel?.destroy();
    this.panel = null;
  }

  openManual() {
    const { controls, cheats, cheatsIntro } = manualPages();
    const line = (x, y, s, style = {}) => this.add.text(x, y, s, { ...FONT, fontSize: '14px', wordWrap: { width: GAME_WIDTH - x - 24 }, ...style });
    this.openPanel('User manual', [
      { label: 'Controls', draw: (pin, top) => controls.map((s, i) => pin(line(36, top + i * 32, `• ${s}`))) },
      {
        label: 'Cheats',
        draw: (pin, top) => [
          pin(line(36, top, cheatsIntro, { fontSize: '13px', color: '#dddddd' })),
          ...cheats.flatMap((c, i) => [
            pin(line(36, top + 40 + i * 40, c.phrase, { color: GOLD })),
            pin(line(300, top + 40 + i * 40, c.text)),
          ]),
        ],
      },
    ]);
  }

  openBestiary() {
    const rows = bestiaryRows(this.progress);
    this.openPanel('Bestiary', [{
      label: `Stopped over all runs: ${rows.reduce((sum, r) => sum + r.count, 0)}`,
      draw: (pin, top) => rows.flatMap((r, i) => {
        const y = top + 34 + i * 76;
        const sprite = makeSprite(this, r.type, 72, y, ENEMIES[r.type].color, 56);
        // Never stopped: a black silhouette (images are tinted, placeholder squares filled).
        if (!r.seen) {
          if (sprite.setTint) sprite.setTint(0x000000); else sprite.setFillStyle(0x000000);
          sprite.setAlpha(0.6);
        }
        return [
          pin(sprite),
          pin(this.add.text(124, y - 18, r.name, { ...FONT, fontSize: '18px', color: r.seen ? GOLD : DIM })),
          pin(this.add.text(124, y + 6, r.seen ? `× ${r.count} stopped` : 'not met yet', { ...FONT, fontSize: '14px', color: r.seen ? '#ffffff' : DIM })),
        ];
      }),
    }]);
  }

  toast(message) {
    const t = this.add.text(GAME_WIDTH / 2, 70, message, { ...FONT, fontSize: '16px', color: '#1b1b1b', backgroundColor: '#ffd700', padding: { x: 12, y: 6 } })
      .setOrigin(0.5).setDepth(10);
    this.tweens.add({ targets: t, alpha: 0, delay: 2200, duration: 400, onComplete: () => t.destroy() });
  }

  // Splash screen on the very first launch: title, the team bobbing, a 404 Ghost walking the carpet.
  // The click it asks for also unlocks browser audio.
  showClickToStart() {
    const cx = GAME_WIDTH / 2;
    const parts = [
      this.add.rectangle(0, 0, GAME_WIDTH, GAME_HEIGHT, 0x1d110b).setOrigin(0),
      this.add.text(cx + 4, 134, 'KeepItNetjes', { ...FONT, fontSize: '52px', color: '#8e1a20', fontStyle: 'bold' }).setOrigin(0.5),
      this.add.text(cx, 130, 'KeepItNetjes', { ...FONT, fontSize: '52px', color: GOLD, fontStyle: 'bold' }).setOrigin(0.5),
      this.add.text(cx, 186, 'by the DotNetjes', { ...FONT, fontSize: '18px', color: '#f8ecd4' }).setOrigin(0.5),
      this.add.rectangle(0, 352, GAME_WIDTH, 18, 0xc0262d).setOrigin(0, 0.5).setStrokeStyle(2, 0xffd700),
    ];
    const people = SPLASH_PEOPLE.map((key, i) => makeSprite(this, key, cx + (i - 2) * 72, 290, 0x3399ff, 48));
    const ghost = makeSprite(this, 'bug', GAME_WIDTH + 30, 340, 0x55cc55, 32);
    const prompt = this.add.text(cx, 420, 'click to start', { ...FONT, fontSize: '18px', color: GOLD }).setOrigin(0.5);
    const cover = this.add.container(0, 0, [...parts, ...people, ghost, prompt]).setDepth(20).setAlpha(0);

    const tweens = [
      this.tweens.add({ targets: cover, alpha: 1, duration: 400 }),
      ...people.map((p, i) => this.tweens.add({ targets: p, y: 282, duration: 300, yoyo: true, repeat: -1, delay: i * 120, ease: 'Stepped' })),
      this.tweens.add({ targets: ghost, x: -30, duration: 7000, repeat: -1 }),
      this.tweens.add({ targets: prompt, alpha: 0.2, duration: 500, yoyo: true, repeat: -1, ease: 'Stepped' }),
    ];

    const blocker = this.add.zone(0, 0, GAME_WIDTH, GAME_HEIGHT).setOrigin(0).setInteractive().setDepth(21);
    blocker.once('pointerdown', () => {
      firstLaunch = false;
      tweens.forEach((t) => t.remove());
      blocker.destroy();
      this.tweens.add({ targets: cover, alpha: 0, duration: 250, onComplete: () => cover.destroy() });
    });
  }
}
