import { describe, it, expect } from 'vitest';
import { scrollDelta } from '../../src/display/camera.js';
import { pinNew, UI_DEPTH } from '../../src/display/pin.js';

const view = { viewW: 768, viewH: 512, edge: 24, speed: 600 };
const noKeys = { left: false, right: false, up: false, down: false };
const at = (pointerX, pointerY, keys = noKeys) => scrollDelta({ pointerX, pointerY, keys, ...view }, 1000);

describe('scrollDelta (edge scroll + arrow keys)', () => {
  it('pointer at the left edge scrolls left', () => {
    expect(at(10, 250).dx).toBeLessThan(0);
  });

  it('pointer at the right edge of the map view scrolls right', () => {
    expect(at(760, 250).dx).toBeGreaterThan(0);
  });

  it('pointer over the shop panel does not scroll', () => {
    expect(at(800, 250)).toEqual({ dx: 0, dy: 0 });
    expect(at(800, 5)).toEqual({ dx: 0, dy: 0 });
  });

  it('pointer at the top edge scrolls up, bottom edge down', () => {
    expect(at(300, 5).dy).toBeLessThan(0);
    expect(at(300, 505).dy).toBeGreaterThan(0);
  });

  it('pointer in the middle does not scroll', () => {
    expect(at(384, 256)).toEqual({ dx: 0, dy: 0 });
  });

  it('pointer outside the game (null) does not scroll', () => {
    expect(at(null, null)).toEqual({ dx: 0, dy: 0 });
  });

  it('arrow keys scroll at speed × time', () => {
    expect(at(384, 256, { ...noKeys, left: true })).toEqual({ dx: -600, dy: 0 });
    expect(scrollDelta({ pointerX: 384, pointerY: 256, keys: { ...noKeys, down: true }, ...view }, 500)).toEqual({ dx: 0, dy: 300 });
  });

  it('arrow keys work while the pointer is over the panel', () => {
    expect(at(800, 250, { ...noKeys, right: true }).dx).toBe(600);
  });

  it('edge and arrow in the same direction do not add up', () => {
    expect(at(10, 250, { ...noKeys, left: true }).dx).toBe(-600);
  });
});

// Minimal Phaser-like scene: display list + event emitters with on/once/emit.
function emitter() {
  const handlers = {};
  return {
    on(e, fn, ctx) { (handlers[e] ||= []).push({ fn, ctx }); return this; },
    once(e, fn, ctx) { (handlers[e] ||= []).push({ fn, ctx, once: true }); return this; },
    emit(e, ...a) { for (const h of [...(handlers[e] || [])]) { h.fn.apply(h.ctx, a); if (h.once) handlers[e].splice(handlers[e].indexOf(h), 1); } },
  };
}
function scene() {
  const s = { children: { list: [] }, events: emitter(), input: emitter() };
  s.input.keyboard = emitter();
  s.add = (extra = {}) => {
    const o = { scrollFactor: 1, depth: 0, setScrollFactor(f) { this.scrollFactor = f; return this; }, setDepth(d) { this.depth = d; return this; }, ...extra };
    s.children.list.push(o);
    return o;
  };
  return s;
}

describe('pinNew (UI stays on screen)', () => {
  it('pins objects (and container children) added during fn; earlier objects untouched', () => {
    const s = scene();
    const before = s.add();
    const child = { scrollFactor: 1, setScrollFactor(f) { this.scrollFactor = f; return this; } };
    const result = pinNew(s, () => {
      s.add();
      s.add();
      s.add({ list: [child] });
      return 'made';
    });
    expect(result).toBe('made');
    expect(s.children.list.slice(1).map((o) => o.scrollFactor)).toEqual([0, 0, 0]);
    expect(child.scrollFactor).toBe(0);
    expect(before.scrollFactor).toBe(1);
  });

  it('also pins objects created later by listeners registered inside fn (end overlay, toast)', () => {
    const s = scene();
    pinNew(s, () => {
      s.events.on('game-over', () => s.add());
      s.input.keyboard.on('keydown', () => s.add());
    });
    s.events.emit('game-over');
    s.input.keyboard.emit('keydown');
    expect(s.children.list.map((o) => o.scrollFactor)).toEqual([0, 0]);
  });

  it('listeners registered outside fn are not affected', () => {
    const s = scene();
    pinNew(s, () => {});
    s.events.on('enemy-killed', () => s.add());
    s.events.emit('enemy-killed');
    expect(s.children.list[0].scrollFactor).toBe(1);
  });

  it('wrapped listeners keep their arguments and context', () => {
    const s = scene();
    const ctx = { name: 'shop' };
    let got;
    pinNew(s, () => {
      s.events.on('speed-changed', function (v) { got = [this.name, v]; }, ctx);
    });
    s.events.emit('speed-changed', 2);
    expect(got).toEqual(['shop', 2]);
  });

  it('pinned UI is drawn above the whole world (enemies walk under the shop panel)', () => {
    expect(UI_DEPTH).toBe(1500);
    const s2 = scene();
    const world = s2.add({ depth: 1100 }); // damage numbers, the highest world depth
    pinNew(s2, () => {
      s2.add(); // shop panel background, depth 0
      s2.add({ depth: 1950 }); // AI toast keeps its depth
      s2.add({ depth: 2000 }); // start/end overlay keeps its depth
    });
    expect(s2.children.list.map((o) => o.depth)).toEqual([1100, 1500, 1950, 2000]);
    expect(world.depth).toBe(1100);
  });
});
