// Owner: A — game clock: game time runs at the chosen speed (1x, 2x, 3x or 4x).
// Gameplay (walking, firing, slows) uses game time; visual tweens stay real-time.
// The speed button cycles through these.
export const SPEEDS = [1, 2, 3, 4];

export function createClock() {
  const clock = {
    speed: 1,
    time: 0, // ms of game time

    // Real frame delta -> game delta; advances game time.
    advance(delta) {
      const scaled = delta * clock.speed;
      clock.time += scaled;
      return scaled;
    },

    toggle() {
      clock.speed = SPEEDS[(SPEEDS.indexOf(clock.speed) + 1) % SPEEDS.length];
      return clock.speed;
    },
  };
  return clock;
}
