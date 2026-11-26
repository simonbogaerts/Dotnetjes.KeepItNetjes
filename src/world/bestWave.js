// Owner: A — best cleared wave, remembered in the browser (round 2 spec 5.4).
// Storage is injectable and every access is guarded: a private window or blocked storage just means
// "no best yet" and the game keeps working.
export const BEST_WAVE_KEY = 'keepitnetjes.bestWave';

// window.localStorage, or null when it doesn't exist or access throws (some private modes).
export function browserStorage() {
  try {
    return globalThis.localStorage ?? null;
  } catch {
    return null;
  }
}

export function loadBest(storage) {
  try {
    const value = Number.parseInt(storage?.getItem(BEST_WAVE_KEY), 10);
    return Number.isFinite(value) && value > 0 ? value : 0;
  } catch {
    return 0;
  }
}

// Stores `wave` when it beats the stored best; returns the (new) best.
export function saveBest(storage, wave) {
  const best = Math.max(loadBest(storage), wave);
  try {
    if (best === wave) storage?.setItem(BEST_WAVE_KEY, String(wave));
  } catch {
    // Storage full or blocked: keep playing, the best just isn't remembered.
  }
  return best;
}
