import { describe, it, expect } from 'vitest';
import { WAVES } from '../../src/config.js';
import { buildSchedule, createWaveRunner } from '../../src/world/waveRunner.js';

// Run the current wave until everything is spawned.
const drain = (runner) => {
  for (let i = 0; i < 1000 && runner.isSpawning(); i++) runner.update(800);
};

describe('wave runner', () => {
  it('buildSchedule puts boss last', () => {
    const schedule = buildSchedule(WAVES[4]);
    expect(schedule).toHaveLength(15);
    expect(schedule.at(-1)).toBe('deadline');
  });

  it('spawns one per interval', () => {
    const runner = createWaveRunner([[{ type: 'bug', count: 3 }]], 800);
    expect(runner.start()).toBe(true);
    expect(runner.update(0)).toEqual(['bug']);
    expect(runner.update(799)).toEqual([]);
    expect(runner.update(1)).toEqual(['bug']);
    expect(runner.update(1600)).toEqual(['bug']);
    expect(runner.isSpawning()).toBe(false);
  });

  it('start is ignored while spawning', () => {
    const runner = createWaveRunner(WAVES, 800);
    expect(runner.start()).toBe(true);
    expect(runner.start()).toBe(false);
    expect(runner.current()).toBe(1);
  });

  it('no start after the last wave', () => {
    const runner = createWaveRunner(WAVES, 800);
    for (let w = 0; w < 5; w++) {
      expect(runner.start()).toBe(true);
      drain(runner);
    }
    expect(runner.current()).toBe(5);
    expect(runner.start()).toBe(false);
  });

  // Checkpoints, Task 3: continuing a run picks up at the next wave.
  it('skipTo(2): the next start() plays the 3rd fixed wave', () => {
    const runner = createWaveRunner(WAVES.slice(0, 4), 800);
    runner.skipTo(2);
    expect(runner.start()).toBe(true);
    expect(runner.current()).toBe(3);
    expect(runner.update(0)).toEqual([buildSchedule(WAVES[2])[0]]);
  });

  it('skipTo(4): the fixed list is used up; a generated wave 5 comes next', () => {
    const runner = createWaveRunner(WAVES.slice(0, 4), 800);
    runner.skipTo(4);
    expect(runner.start()).toBe(false);
    expect(runner.startWith([{ type: 'bug', count: 1 }])).toBe(true);
    expect(runner.current()).toBe(5);
  });
});
