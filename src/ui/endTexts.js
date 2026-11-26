// Owner: C — texts for the end-of-run summary (pure, tested with Vitest).
// payload = the phase-3 'game-over' payload: { wave, mapName, kills, warrantsEarned, cheated }.
// A run is endless and always ends by losing or giving up.
const plural = (n, word) => `${n} ${word}${n === 1 ? '' : 's'}`;

export function endTexts({ wave = 0, warrantsEarned = 0, cheated = false }, bestWave = 0) {
  const survived = Math.max(0, wave - 1); // the wave you fell on doesn't count
  const lines = [`Survived ${plural(survived, 'wave')}`];
  if (warrantsEarned > 0) lines.push(`+${warrantsEarned} 🎫 ${warrantsEarned === 1 ? 'warrant' : 'warrants'}`);
  if (bestWave > 0) lines.push(`Best: wave ${bestWave}`);
  if (cheated) lines.push('AI-assisted runs earn no warrants');
  return { title: 'The bell has fallen...', lines };
}
