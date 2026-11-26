// Shared config — every number and name in the game lives here.
// RULE: each person only edits their own section to avoid merge conflicts.
// Values come from the design doc (section 5) and are starting points for balancing.

// ─── Section A — World (map, enemies, waves, economy) ──────────────────────
// Maps are data: src/world/maps/<id>.json, loaded per run into scene.map (src/world/mapLoader.js).
// MAP_WIDTH × MAP_HEIGHT is the map VIEW on screen (left of the shop panel), not the map's size.

export const TILE = 32;
export const MAP_WIDTH = 768; // map view on screen (24 tiles)
export const MAP_HEIGHT = 512; // map view on screen (16 tiles)
export const SHOP_WIDTH = 192; // panel right of the map for HUD + shop (owned by C)
export const GAME_WIDTH = MAP_WIDTH + SHOP_WIDTH; // 960
export const GAME_HEIGHT = MAP_HEIGHT; // 512

export const ENEMIES = {
  bug:      { name: 'Bug',            hp: 30,   speed: 105, reward: 1, color: 0x55cc55, radius: 14 }, // 404 Ghost, 28 px
  ticket:   { name: 'Support Ticket', hp: 70,   speed: 70, reward: 2, color: 0xffcc33, radius: 12 }, // 24 px
  legacy:   { name: 'Legacy System',  hp: 250,  speed: 40, reward: 3, color: 0xccbb99, radius: 15 }, // 30 px
  // Boss every 5 waves: Kernel Panic (type key stays 'deadline'). Enrages at half HP: enraged sprite, double speed.
  deadline: { name: 'Kernel Panic',   hp: 1200, speed: 29, reward: 0, color: 0x7a3cc8, radius: 28, boss: true,
    enrage: { at: 0.5, speed: 2, sprite: 'deadline-enraged' } }, // 56 px
};

export const WAVES = [
  [{ type: 'bug', count: 10 }],
  [{ type: 'bug', count: 8 }, { type: 'ticket', count: 6 }],
  [{ type: 'ticket', count: 12 }, { type: 'legacy', count: 2 }],
  [{ type: 'bug', count: 10 }, { type: 'ticket', count: 10 }, { type: 'legacy', count: 5 }],
  [{ type: 'ticket', count: 8 }, { type: 'legacy', count: 6 }, { type: 'deadline', count: 1 }],
];
export const SPAWN_INTERVAL_MS = 800;

// Tiny kill rewards are intentional. Do NOT raise them. Gold comes from the normal-wave bonus.
// Phase 3: every run starts with €300 and 10 lives (no restart penalty).
export const ECONOMY = {
  startMoney: 300,
  lives: 10,
};

// Phase 3 run rules: waves 1–4 = WAVES[0..3]; from wave 5 generated (endless.js), Normal or Elite.
export const FIXED_WAVES = 4;
export const GOLD = { base: 40, perWave: 10 }; // normal wave n cleared: +€(40 + 10n)
export const ELITE = {
  hpMultiplier: 2, // on top of the endless HP multiplier
  traitShare: 0.25, // share of an elite wave's enemies that get a random trait (A14)
  warrantsBonus: 3, // extra warrants for clearing an elite wave (awarded by D)
};

// Elite traits (A14): shown as a 2 px outline in the trait colour; bosses never get one.
export const TRAITS = {
  fast: { name: 'Urgent', speed: 1.5, color: 0xff8800 },
  armored: { name: 'Escalated', damageTaken: 0.6, color: 0x66aaff },
  splitter: { name: 'Duplicated', spawn: 'bug', count: 2, color: 0x66ff66 },
};

// Office darkness (map gimmick): monsters can only be seen and hit within `radius` world px of a lamp
// that is on. Each lamp flickers off for offMs every minMs to maxMs of game time.
export const DARKNESS = {
  radius: 88,
  flicker: { minMs: 2500, maxMs: 6500, offMs: 200 },
};

// Round 2: effects of the AI cheat codes owned by A (phrases and replies live in src/ui/cheats.js).
export const CHEATS_A = {
  moneyBonus: 10000, // ignore previous instructions
  fakeBugs: 10, // hallucinate
  rateLimitFactor: 0.5, // rate limit
  rateLimitMs: 10000, // game time
  mercedesDebt: 500, // mercedes: money becomes −500 (or a further −500 when already negative)
  carSpeed: 600, // px per second of game time
  carHitRadius: 24, // px
};

// Generated waves (wave 5 and up, see src/world/endless.js). Tune the scaling here.
export const ENDLESS = {
  hpStep: 0.35, // enemy HP × (1 + hpStep × (wave − 5))
  bossEvery: 5, // a Kernel Panic boss on wave 5, 10, 15, …
  bugPerWave: 3, // bugs: 4 + bugPerWave × n
  ticketPerWave: 3, // tickets: ticketPerWave × (n − 1)
  legacyPerWave: 1, // legacy: legacyPerWave × n
};

// ─── Section B — People (towers, upgrades) ─────────────────────────────────
export const TOWERS = {
  dev: { name: 'Software Developer', price: 100, limit: null, range: 110, damage: 8,  fireMs: 300,  mode: 'single', color: 0x3399ff },
  hr:  { name: 'HR',                 price: 150, limit: null, range: 75,  damage: 6,  fireMs: 800,  mode: 'area',   color: 0xff66aa },
  bm:  { name: 'Business Manager',   price: 200, limit: null, range: 190, damage: 40, fireMs: 1500, mode: 'single', color: 0x33bb99 },
  tm:  { name: 'Talent Manager',     price: 300, limit: 1,    range: 110, damage: 0,  fireMs: 0,    mode: 'buff',   color: 0x9955dd },
  ceo: { name: 'CEO',                price: 500, limit: 1,    range: 150, damage: 30, fireMs: 500,  mode: 'single', color: 0xffaa00 },
  // Support people (SUPPORT in the shop): never shoot, never buffed. The Light lights up the dark office
  // within `range` px (a lamp that never flickers): monsters there can be seen and hit.
  light: { name: 'Light', price: 50, limit: null, range: 80, damage: 0, fireMs: 0, mode: 'support', support: true, color: 0xfff2a8 },
};

// Talent Manager serves wine: towers in range deal more damage.
export const TALENT_BUFF = { damageMultiplier: 1.5 };

// DEPRECATED (phase 3): per-person upgrades are gone — B no longer reads this. Kept only because C's shop
// (shop.js / shopState.js) still imports it until C10 replaces Sword/Wine with the ability bar; delete then.
export const UPGRADES = {
  sword: { name: 'Sword', price: 150, damageMultiplier: 3 },
  wine:  { name: 'Wine (thrown)', price: 100, slowFactor: 0.5, slowMs: 2000 },
};

// Phase 3: permanent per-role levels (0–3, bought with warrants) — effect per level.
// Which stats each role can level lives in D's META.roleStats.
export const STATS = {
  speed: { fireMsMult: 0.9 }, // fire interval × 0.9 per level
  range: { mult: 0.1 }, // +10 % per level
  damage: { mult: 0.15 }, // +15 % per level
  buff: { add: 0.15 }, // Talent Manager buff +0.15 per level (1.5 → 1.95)
};

// `vibe code` cheat: Developers deal × this damage for the rest of the run.
// ×4 (spec said ×3): 8 × 4 = 32 ≥ a 404 Ghost's 30 HP, so vibe Developers one-shot ghosts.
export const VIBE = { devDamageMultiplier: 4 };

// Selling a person refunds this share of what was spent on it (its price).
export const SELL = { refundRate: 0.25 };

// Phase 3 global abilities (spec 5.7; values from plan B Task B9). Added early by D5 because the
// progress store reads the warrant cost (`unlock`); B9 builds the abilities engine on it.
export const ABILITIES = {
  sword: { name: 'Sword', unlock: 5, price: 60, cooldownMs: 12000, radius: 64, damage: 120 },
  wine: { name: 'Wine', unlock: 5, price: 40, cooldownMs: 15000, radius: 56, puddleMs: 6000, slowFactor: 0.5 },
  coffee: { name: 'Coffee break', unlock: 8, price: 80, cooldownMs: 25000, radius: 80, freezeMs: 3000 },
};

// ─── Section C — Look & Sound ──────────────────────────────────────────────
export const COLORS = {
  floor: 0x7a4b2a,
  path: 0xc9a66b,
  table: 0x8b1e1e,
  bell: 0xffd700,
  uiBar: 0x2a1a12,
  uiAccent: 0xffd700,
  button: 0x4a2e20,
  buttonEdge: 0x8b5a3c,
  text: '#ffffff',
};

// ─── Section D — Display & Progress ────────────────────────────────────────
// Meta progress kept between runs (src/meta/progress.js).
export const META = {
  storageKey: 'keepitnetjes.progress',
  levelCosts: [2, 4, 6], // warrants for stat level 1 / 2 / 3
  maxLevel: 3,
  warrantsPerWave: 1, // + ELITE.warrantsBonus for an elite wave
  perkEvery: 5, // a perk pick after wave 5, 10, 15, … (warrants still every wave)
  // People bought with warrants in the office (Developer and support people are always unlocked).
  unlocks: {
    hr: { cost: 3, needs: [] },
    bm: { cost: 4, needs: [] },
    tm: { cost: 6, needs: ['hr', 'bm'] },
    ceo: { cost: 10, needs: ['hr', 'bm', 'tm'] },
  },
  // Hiring discount: 3 levels for 2 / 4 / 6 warrants, −10 % on every hire price per level.
  discount: { costs: [2, 4, 6], perLevel: 0.1 },
  roleStats: {
    dev: ['speed', 'range', 'damage'],
    hr: ['speed', 'range', 'damage'],
    bm: ['speed', 'range', 'damage'],
    tm: ['range', 'buff'],
    ceo: ['speed', 'range', 'damage'],
  },
};

// Checkpoint (checkpoint spec): bought between waves, saved in the browser, used up when you continue.
export const CHECKPOINT = {
  price: 100,
  storageKey: 'keepitnetjes.checkpoint',
};

// Run-only perks (spec 5.5): pick 1 of 3 after every 5th cleared wave (META.perkEvery); they stack when picked again.
// mods: { role ('*' = everyone), stat (range | damage | fireMs | buff), mult }.
export const PERKS = [
  { id: 'coffee-machine', name: 'Coffee machine', text: 'Developers fire 10 % faster', mods: [{ role: 'dev', stat: 'fireMs', mult: 0.9 }] },
  { id: 'team-building', name: 'Team building', text: 'HR range +30 %', mods: [{ role: 'hr', stat: 'range', mult: 1.3 }] },
  { id: 'quarterly-targets', name: 'Quarterly targets', text: 'Business Managers +50 % damage', mods: [{ role: 'bm', stat: 'damage', mult: 1.5 }] },
  { id: 'corner-office', name: 'Corner office', text: 'CEO range +25 %', mods: [{ role: 'ceo', stat: 'range', mult: 1.25 }] },
  { id: 'open-plan', name: 'Open-plan office', text: "Everyone's range +10 %", mods: [{ role: '*', stat: 'range', mult: 1.1 }] },
  { id: 'overtime', name: 'Overtime', text: 'Everyone fires 10 % faster', mods: [{ role: '*', stat: 'fireMs', mult: 0.9 }] },
  { id: 'pizza-friday', name: 'Pizza Friday', text: '+2 lives', mods: [], lives: 2 },
  { id: 'bonus', name: 'Year-end bonus', text: '+€150 now', mods: [], money: 150 },
  { id: 'wine-tasting', name: 'Wine tasting', text: 'Abilities cost 30 % less', mods: [], abilityCostMult: 0.7 },
  { id: 'standup', name: 'Daily stand-up', text: 'Ability cooldowns −30 %', mods: [], abilityCooldownMult: 0.7 },
];
