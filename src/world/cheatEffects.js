// Owner: A — what the AI cheat codes do to the world (round 2, spec 5.3).
// C detects the typed phrase and emits 'cheat-activated' (id); B handles 'vibe'.
import { CHEATS_A, SPAWN_INTERVAL_MS } from '../config.js';
import { stepAlongPath } from './map.js';
import { spawnEnemy } from './enemies.js';
import { makeSprite } from '../assets.js';

// size 96 = 2× the 48 px car art (crisp pixels, car is ~3 tiles long).
const CAR = { key: 'car', color: 0xc0c0c0, size: 96, depth: 850 };

export function createCheatEffects(scene) {
  const { gameState } = scene;
  let fakesLeft = 0; // hallucinate queue
  let sinceFake = 0;
  let firstFakePending = false;
  const cars = [];

  const aliveEnemies = () => gameState.enemies.filter((e) => e.alive);

  const effects = {
    money: () => gameState.earn(CHEATS_A.moneyBonus),
    clear: () => aliveEnemies().forEach((e) => e.remove()), // no reward, no leak
    hallucinate: () => {
      if (fakesLeft === 0) firstFakePending = true;
      fakesLeft += CHEATS_A.fakeBugs;
    },
    ratelimit: () => aliveEnemies().forEach((e) => e.applySlow(CHEATS_A.rateLimitFactor, CHEATS_A.rateLimitMs)),
    agi: () => { gameState.immortal = true; },
    mercedes: () => {
      const { money } = gameState;
      gameState.setMoney(money < 0 ? money - CHEATS_A.mercedesDebt : -CHEATS_A.mercedesDebt);
      // Phase 3: the crash also costs all lives but one (never a game over; also fine with agi).
      if (gameState.lives > 1) {
        gameState.lives = 1;
        scene.events.emit('lives-changed', 1);
      }
      // One car down every route, so every branch is cleared.
      for (const points of scene.map.routes) {
        const start = points[0];
        cars.push({
          points,
          pos: { x: start.x, y: start.y, segment: 0 },
          sprite: makeSprite(scene, CAR.key, start.x, start.y, CAR.color, CAR.size).setDepth(CAR.depth),
        });
      }
    },
  };

  scene.events.on('cheat-activated', (id) => {
    if (gameState.over) return;
    gameState.cheated = true; // every cheat, also B's 'vibe'
    effects[id]?.();
  });

  // Removes every living enemy within the hit radius of (x, y): no reward, no leak.
  function runOver(x, y) {
    for (const e of aliveEnemies()) {
      if (Math.hypot(e.x - x, e.y - y) <= CHEATS_A.carHitRadius) e.remove();
    }
  }

  function updateCar(car, delta) {
    let left = (CHEATS_A.carSpeed * delta) / 1000;
    runOver(car.pos.x, car.pos.y);
    // Small steps so a fast car (or a long frame at 2x) never skips over an enemy.
    while (left > 0 && !car.done) {
      const step = stepAlongPath(car.points, car.pos, Math.min(left, CHEATS_A.carHitRadius));
      car.pos = { x: step.x, y: step.y, segment: step.segment };
      left -= step.moved;
      runOver(step.x, step.y);
      if (step.done || step.moved === 0) car.done = true;
    }
    // Face the way it drives (the art faces right); keep the last facing on vertical stretches.
    const dx = car.pos.x - car.sprite.x;
    if (dx !== 0 && car.sprite.setFlipX) car.sprite.setFlipX(dx < 0);
    car.sprite.setPosition(car.pos.x, car.pos.y);
    if (car.done) {
      car.sprite.destroy();
      scene.events.emit('mercedes-crash', { x: car.pos.x, y: car.pos.y });
    }
  }

  return {
    // delta = game-time delta (already scaled by 2x speed).
    update(delta) {
      if (fakesLeft > 0) {
        if (firstFakePending) {
          firstFakePending = false;
          sinceFake = 0;
          fakesLeft--;
          spawnEnemy(scene, 'bug', { fake: true });
        } else {
          sinceFake += delta;
          while (fakesLeft > 0 && sinceFake >= SPAWN_INTERVAL_MS) {
            sinceFake -= SPAWN_INTERVAL_MS;
            fakesLeft--;
            spawnEnemy(scene, 'bug', { fake: true });
          }
        }
      }
      for (const car of [...cars]) {
        updateCar(car, delta);
        if (car.done) cars.splice(cars.indexOf(car), 1);
      }
    },
  };
}
