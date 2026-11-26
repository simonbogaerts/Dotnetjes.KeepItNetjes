// Fixes-02 Task 7: bestiary rows in the office.
import { describe, it, expect } from 'vitest';
import { bestiaryRows } from '../../src/meta/bestiaryText.js';
import { freshProgress } from '../../src/meta/progress.js';

describe('bestiary rows', () => {
  it('rows in ENEMIES order, unseen as ???', () => {
    expect(bestiaryRows({ ...freshProgress(), bestiary: { ticket: 7 } })).toEqual([
      { type: 'bug', name: '???', count: 0, seen: false },
      { type: 'ticket', name: 'Support Ticket', count: 7, seen: true },
      { type: 'legacy', name: '???', count: 0, seen: false },
      { type: 'deadline', name: '???', count: 0, seen: false },
    ]);
  });
});