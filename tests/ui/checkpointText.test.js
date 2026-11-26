// Checkpoints, Task 5: toast texts for saving a checkpoint (button or `commit`) and for a refusal.
import { describe, it, expect } from 'vitest';
import { savedToasts, refusedToast, CONTINUE_LABEL } from '../../src/ui/checkpointText.js';
import { replyFor } from '../../src/ui/cheats.js';

describe('checkpoint toasts', () => {
  it('bought with the button: one toast', () => {
    expect(savedToasts(3, false)).toEqual(['📍 Checkpoint saved at wave 3']);
  });

  it('set with commit: the AI reply first, then the saved toast', () => {
    expect(savedToasts(7, true)).toEqual([replyFor('commit'), '📍 Checkpoint saved at wave 7']);
  });

  it('refused: why, or nothing after the run', () => {
    expect(refusedToast('wave')).toBe('Commit rejected: wave still running ⛔');
    expect(refusedToast('perk')).toBe('Pick a perk first');
    expect(refusedToast('money')).toBe('Not enough budget for a checkpoint');
    expect(refusedToast('over')).toBeNull();
  });

  it('end overlay label', () => {
    expect(CONTINUE_LABEL(12)).toBe('↺ Continue from wave 12');
  });
});
