// Owner: C — which sound a game event plays (pure, tested with Vitest; no Howler here).
// Returns a sound name from sound.js, or null for silence.
export function sfxForEvent(event, ...args) {
  switch (event) {
    case 'tower-placed':
      return args[1]?.restored ? null : 'place'; // people restored from a checkpoint come back silently
    case 'tower-shot': {
      const [tower] = args;
      return tower?.key === 'tm' ? null : `shoot-${tower?.key}`; // Talent Manager never shoots
    }
    case 'enemy-killed':
      return `die-${args[0]?.type}`;
    case 'tower-sold':
      return 'sell';
    case 'enemy-leaked':
      return 'bell';
    case 'game-over':
      return args[0]?.won ? 'win' : 'lose'; // phase 3: always a loss
    // Phase 3
    case 'ability-used':
      return ['sword', 'wine', 'coffee'].includes(args[0]) ? args[0] : null;
    case 'perk-pick':
      return 'perk';
    case 'warrants-earned':
      return 'warrant';
    case 'next-wave':
      return args[0]?.elite ? 'elite' : null;
    default:
      return null; // includes 'tower-upgraded': upgrades are silent
  }
}
