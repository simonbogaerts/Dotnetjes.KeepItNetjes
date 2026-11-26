// Guards the restart fix (A4): every custom event used anywhere in src/ must be in GAME_EVENTS,
// otherwise its listeners survive scene.restart() and run twice in the next game.
import { describe, it, expect } from 'vitest';
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join, relative } from 'node:path';
import { GAME_EVENTS } from '../src/gameEvents.js';

const SRC = join(import.meta.dirname, '..', 'src');
// Phaser's own scene events: never cleared by us.
const PHASER_EVENTS = ['addedtoscene', 'shutdown', 'destroy', 'update', 'preupdate', 'postupdate', 'pause', 'resume', 'sleep', 'wake'];

const jsFiles = (dir) =>
  readdirSync(dir).flatMap((name) => {
    const path = join(dir, name);
    return statSync(path).isDirectory() ? jsFiles(path) : path.endsWith('.js') ? [path] : [];
  });

// Event names used in the source, with where they were found.
function usedEventNames() {
  const found = new Map();
  const add = (name, where) => found.has(name) || found.set(name, where);
  for (const file of jsFiles(SRC)) {
    readFileSync(file, 'utf8').split(/\r?\n/).forEach((line, i) => {
      const where = `${relative(SRC, file)}:${i + 1}`;
      // scene.events.on/once/emit/off('name' …)
      for (const m of line.matchAll(/events\.(?:on|once|emit|off)\(\s*['"]([^'"]+)['"]/g)) add(m[1], where);
      // helpers like sound.js' on('tower-placed', …) or state.js' emit('money-changed', …):
      // custom names are lower-case-with-dashes
      for (const m of line.matchAll(/\b(?:on|once|emit|off)\(\s*['"]([a-z]+(?:-[a-z]+)+)['"]/g)) add(m[1], where);
      // ['a-b', 'c-d'].forEach((e) => scene.events.on(e, …))  or  ['a-b', 'c-d'].forEach(on) (sound.js)
      if (/events\.(?:on|once|off)\(\s*[a-zA-Z_]\w*\s*,/.test(line) || /\]\s*\.forEach\(\s*[a-zA-Z_]\w*\s*\)/.test(line)) {
        for (const m of line.matchAll(/['"]([a-z]+(?:-[a-z]+)+)['"]/g)) add(m[1], where);
      }
    });
  }
  return found;
}

describe('game events coverage', () => {
  it('finds the events the game uses (sanity check of the scanner)', () => {
    const names = [...usedEventNames().keys()];
    expect(names).toEqual(expect.arrayContaining(['money-changed', 'next-wave', 'tower-placed', 'enemy-killed']));
  });

  it('every custom event used in src/ is listed in GAME_EVENTS', () => {
    const missing = [...usedEventNames()]
      .filter(([name]) => !GAME_EVENTS.includes(name) && !PHASER_EVENTS.includes(name))
      .map(([name, where]) => `${name} (${where})`);
    expect(missing, 'add these to GAME_EVENTS in src/gameEvents.js').toEqual([]);
  });
});
