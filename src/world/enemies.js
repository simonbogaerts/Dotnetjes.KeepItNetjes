// Owner: A — enemies walking the path.
// Contract for B: every enemy has x, y, alive, progress, takeDamage(amount), applySlow(factor, ms).
// Round 2: maxHp, fake; emits 'enemy-hit' (enemy, amount) for every hit on a living enemy.
import { ENEMIES, TRAITS } from '../config.js';
import { stepAlongPath } from './map.js';
import { makeSprite } from '../assets.js';

const TIPSY_COLOR = 0xb36bff; // purple: enemy hit by thrown wine
const BAR = { width: 20, height: 3, gap: 6, bg: 0x222222 }; // gap: px between the sprite top and the bar

// Health bar colour: green at full health → red when almost dead.
const barColor = (ratio) => {
  const r = Math.round(255 * Math.min(1, 2 * (1 - ratio)));
  const g = Math.round(255 * Math.min(1, 2 * ratio));
  return (r << 16) | (g << 8);
};

export class Enemy {
  // at = { x, y, segment, progress }: start mid-route (children of a Duplicated enemy).
  constructor(scene, type, { hpMultiplier = 1, fake = false, route = 0, trait = null, at = null } = {}) {
    const def = ENEMIES[type];
    this.scene = scene;
    this.type = type;
    this.def = def;
    this.maxHp = Math.round(def.hp * hpMultiplier);
    this.hp = this.maxHp;
    this.fake = fake; // `hallucinate` cheat: no reward, vanishes halfway
    this.alive = true;
    this.route = route; // index into scene.map.routes
    this.points = scene.map.routes[route];
    this.routeLength = scene.map.routeLengths[route];
    this.progress = at?.progress ?? 0; // px travelled along its route
    this.remaining = this.routeLength - this.progress; // px left to the bell (phase 3 targeting: lowest first)
    this.segment = at?.segment ?? 0;
    this.slows = []; // active slows { factor, until } — each ends on its own time
    this.slowFactor = 1; // the strongest active slow (0 = frozen)
    this.slowUntil = 0; // when the last active slow ends
    this.trait = def.boss ? null : trait; // elite trait id (bosses never get one)
    this.enraged = false; // boss below def.enrage.at HP: enraged sprite, faster
    const start = at ?? this.points[0];
    // C's sprite for this enemy type when loaded, otherwise a coloured square.
    this.sprite = makeSprite(scene, type, start.x, start.y, def.color, def.radius * 2);
    // Elite trait: a 2 px outline in the trait's colour that follows the enemy.
    if (this.trait) {
      const size = def.radius * 2 + 4;
      this.outline = scene.add.rectangle(start.x, start.y, size, size)
        .setStrokeStyle(2, TRAITS[this.trait].color)
        .setDepth(650);
    }
    // Office darkness: only lit enemies can be seen and hit (scene.lighting; always lit elsewhere).
    this.lit = this.litAt(start.x, start.y);
    scene.events.emit('enemy-lit', this, this.lit);
  }

  litAt(x, y) {
    return this.scene.lighting?.isLit(x, y) ?? true;
  }

  // Re-checks the light; emits 'enemy-lit' only when it changes.
  refreshLit() {
    const lit = this.litAt(this.sprite.x, this.sprite.y);
    if (lit === this.lit) return;
    this.lit = lit;
    this.scene.events.emit('enemy-lit', this, lit);
  }

  get x() { return this.sprite.x; }
  get y() { return this.sprite.y; }

  update(delta) {
    if (this.slows.length) this.refreshSlow();
    const speed = this.def.speed * (this.trait === 'fast' ? TRAITS.fast.speed : 1) * (this.enraged ? this.def.enrage.speed : 1);
    const move = (speed * this.slowFactor * delta) / 1000;
    const step = stepAlongPath(this.points, { x: this.sprite.x, y: this.sprite.y, segment: this.segment }, move);
    this.sprite.setPosition(step.x, step.y);
    this.segment = step.segment;
    this.progress += step.moved;
    this.remaining = Math.max(0, this.routeLength - this.progress);
    this.moveHealthBar();
    this.outline?.setPosition(step.x, step.y);
    this.refreshLit();

    if (this.fake && this.progress >= this.routeLength / 2) this.remove(); // vanishes silently
    else if (step.done) this.reachBell();
  }

  takeDamage(amount) {
    if (!this.alive) return;
    if (this.trait === 'armored') amount *= TRAITS.armored.damageTaken; // Escalated
    this.hp -= amount;
    this.scene.events.emit('enemy-hit', this, amount);
    if (this.hp <= 0) {
      this.remove();
      if (!this.fake) {
        this.scene.gameState.kills += 1;
        const byType = this.scene.gameState.killsByType;
        if (byType) byType[this.type] = (byType[this.type] ?? 0) + 1;
        this.scene.gameState.earn(this.def.reward);
      }
      this.scene.events.emit('enemy-killed', this);
      if (this.trait === 'splitter') this.split();
    } else {
      this.showHealth();
      this.checkEnrage();
    }
  }

  // Boss at or below half HP: swaps to the enraged sprite and speeds up (once).
  checkEnrage() {
    const { enrage } = this.def;
    if (!enrage || this.enraged || this.hp > this.maxHp * enrage.at) return;
    this.enraged = true;
    if (this.sprite.setTexture && this.scene.textures.exists(enrage.sprite)) {
      const { displayWidth, displayHeight } = this.sprite;
      this.sprite.setTexture(enrage.sprite).setDisplaySize(displayWidth, displayHeight);
    }
    this.scene.events.emit('boss-enraged', this);
  }

  // Health bar: only once damaged.
  showHealth() {
    if (!this.healthBar) {
      const { add } = this.scene;
      this.healthBar = {
        bg: add.rectangle(0, 0, BAR.width, BAR.height, BAR.bg).setDepth(700),
        fill: add.rectangle(0, 0, BAR.width, BAR.height, barColor(1)).setOrigin(0, 0.5).setDepth(701),
      };
      this.moveHealthBar();
    }
    const ratio = Math.max(0, this.hp / this.maxHp);
    this.healthBar.fill.setSize(Math.round(BAR.width * ratio), BAR.height).setFillStyle(barColor(ratio));
  }

  moveHealthBar() {
    if (!this.healthBar) return;
    const y = this.y - (this.def.radius + BAR.gap);
    this.healthBar.bg.setPosition(this.x, y);
    this.healthBar.fill.setPosition(this.x - BAR.width / 2, y);
  }

  // Each slow keeps its own end time; the enemy moves at the strongest one still running. So a 2 s wine hit
  // doesn't cut a 10 s `rate limit` short, and a 3 s Coffee freeze doesn't last as long as the rate limit.
  applySlow(factor, ms) {
    const until = this.scene.gameTime + ms;
    const same = this.slows.find((s) => s.factor === factor);
    if (same) same.until = Math.max(same.until, until);
    else this.slows.push({ factor, until });
    this.refreshSlow();
  }

  // Drops slows that ended (game time) and applies the strongest one left.
  refreshSlow() {
    const now = this.scene.gameTime;
    this.slows = this.slows.filter((s) => s.until > now);
    if (this.slows.length === 0) {
      this.endSlow();
      return;
    }
    this.slowFactor = Math.min(...this.slows.map((s) => s.factor));
    this.slowUntil = Math.max(...this.slows.map((s) => s.until));
    this.setTipsyLook(true);
  }

  endSlow() {
    this.slows = [];
    this.slowFactor = 1;
    this.setTipsyLook(false);
  }

  // Images can be tinted; the coloured-square fallback (a Phaser Shape) can only change its fill.
  setTipsyLook(tipsy) {
    if (this.sprite.setTint) {
      if (tipsy) this.sprite.setTint(TIPSY_COLOR);
      else this.sprite.clearTint();
    } else {
      this.sprite.setFillStyle(tipsy ? TIPSY_COLOR : this.def.color);
    }
  }

  reachBell() {
    this.remove();
    this.scene.events.emit('enemy-leaked', this);
    const { gameState } = this.scene;
    gameState.loseLife(this.def.boss ? gameState.lives : 1);
  }

  // Duplicated: on death, plain bugs appear at its spot on its route (not elite-doubled, no trait).
  split() {
    const { spawn, count } = TRAITS.splitter;
    const at = { x: this.x, y: this.y, segment: this.segment, progress: this.progress };
    for (let i = 0; i < count; i++) spawnEnemy(this.scene, spawn, { route: this.route, at });
  }

  // Removes the enemy without reward or leak (also used by the cheats).
  remove() {
    this.alive = false;
    this.sprite.destroy();
    this.outline?.destroy();
    this.healthBar?.bg.destroy();
    this.healthBar?.fill.destroy();
  }
}

// Without a given route the enemy picks one of the map's routes at random (scene.rng for tests).
export function spawnEnemy(scene, type, opts = {}) {
  let { route } = opts;
  if (route === undefined) {
    const n = scene.map.routes.length;
    route = Math.min(n - 1, Math.floor((scene.rng ?? Math.random)() * n));
  }
  const enemy = new Enemy(scene, type, { ...opts, route });
  scene.gameState.enemies.push(enemy);
  return enemy;
}

export function updateEnemies(scene, delta) {
  const { gameState } = scene;
  gameState.enemies.forEach((e) => e.alive && e.update(delta));
  gameState.enemies = gameState.enemies.filter((e) => e.alive);
}
