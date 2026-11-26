// Pure combat rules for people (towers). No Phaser here — tested with Vitest.
// Ranges, damage and buff strength come from tower.stats (see stats.js), not TOWERS[key].

const distance = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);

// Alive and visible: on the dark office map only enemies in a lamp's light can be hit
// (enemy.lit; enemies without the field count as lit).
export const hittable = (e) => e.alive && e.lit !== false;

// Is the enemy within the tower's range (distance between centres)?
export function inRange(tower, enemy) {
  return distance(tower, enemy) <= tower.stats.range;
}

// All living, lit enemies the tower can reach (used by 'area' towers such as HR).
export function targetsInRange(tower, enemies) {
  return enemies.filter((e) => hittable(e) && inRange(tower, e));
}

// The living, lit, reachable enemy closest to the bell (fewest px left on its route), or null.
// Uses `remaining`, not `progress`: on branching maps the enemy that walked furthest may be on a longer route.
export function pickTarget(tower, enemies) {
  let best = null;
  for (const e of targetsInRange(tower, enemies)) {
    if (!best || e.remaining < best.remaining) best = e;
  }
  return best;
}

// Talent Managers (other than this tower) that have this tower within their range.
const buffers = (tower, towers) =>
  towers.filter((t) => t !== tower && t.key === 'tm' && distance(t, tower) <= t.stats.range);

// Returns a boolean, so a tower is never buffed twice. Support people (Light) are never buffed.
export function isBuffed(tower, towers) {
  return !tower.def?.support && buffers(tower, towers).length > 0;
}

// Should this person shoot now (game time)? Never for the Talent Manager (buff) or support people.
export function readyToFire(tower, time) {
  if (tower.def.support || tower.def.mode === 'buff') return false;
  return time - tower.lastShot >= tower.stats.fireMs;
}

export function towerDamage(tower, towers) {
  const buff = Math.max(1, ...buffers(tower, towers).map((t) => t.stats.buff));
  return tower.stats.damage * buff;
}

// One shot: area towers (HR) hit everyone in range; single-target towers hit only the enemy closest to
// the bell. Each enemy is hit at most once. Returns the targets hit ([] = no shot).
export function shoot(tower, towers, enemies) {
  const area = tower.def.mode === 'area';
  const targets = area ? targetsInRange(tower, enemies) : [pickTarget(tower, enemies)].filter(Boolean);
  if (targets.length === 0) return targets;
  const damage = towerDamage(tower, towers);
  for (const target of targets) target.takeDamage(damage);
  return targets;
}
