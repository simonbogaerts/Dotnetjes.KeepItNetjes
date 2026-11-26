// Owner: C — texts for checkpoints (pure, tested with Vitest).
import { replyFor } from './cheats.js';

export const CONTINUE_LABEL = (wave) => `↺ Continue from wave ${wave}`;

// Toasts after a checkpoint was saved, in order. Set with the `commit` cheat: the AI reply comes first.
export function savedToasts(wave, viaCommit) {
  const saved = `📍 Checkpoint saved at wave ${wave}`;
  return viaCommit ? [replyFor('commit'), saved] : [saved];
}

// Why a checkpoint was refused (D's 'checkpoint-refused' reason); null = no toast (the run is over).
export function refusedToast(reason) {
  return {
    wave: 'Commit rejected: wave still running ⛔',
    perk: 'Pick a perk first',
    money: 'Not enough budget for a checkpoint',
  }[reason] ?? null;
}
