// Generates the game's 8-bit sound effects as WAV files in public/assets/sfx/.
// Run: node tools/make-sfx.mjs   (deterministic: same output every run)
import { writeFileSync, mkdirSync } from 'node:fs';

const RATE = 22050;
const OUT = new URL('../public/assets/sfx/', import.meta.url);

// ── tiny synth ──
let seed = 1;
const noise = () => ((seed = (seed * 16807) % 2147483647) / 2147483647) * 2 - 1;
const square = (p) => (p % 1 < 0.5 ? 1 : -1);
const tri = (p) => 4 * Math.abs((p % 1) - 0.5) - 1;
const sine = (p) => Math.sin(2 * Math.PI * p);
const WAVES = { square, tri, sine, noise: () => noise() };

// One voice: frequency glides from f0 to f1, volume envelope attack/decay, optional vibrato.
function voice({ wave = 'square', f0, f1 = f0, dur, vol = 0.5, attack = 0.005, vib = 0, vibHz = 0, start = 0, curve = 1 }) {
  return { wave, f0, f1, dur, vol, attack, vib, vibHz, start, curve };
}

function render(voices, tail = 0.02) {
  const total = Math.max(...voices.map((v) => v.start + v.dur)) + tail;
  const buf = new Float32Array(Math.ceil(total * RATE));
  for (const v of voices) {
    let phase = 0;
    const n = Math.floor(v.dur * RATE);
    const off = Math.floor(v.start * RATE);
    let held = 0;
    for (let i = 0; i < n; i++) {
      const t = i / RATE;
      const k = Math.pow(i / n, v.curve);
      const f = v.f0 + (v.f1 - v.f0) * k + (v.vib ? v.vib * Math.sin(2 * Math.PI * v.vibHz * t) : 0);
      phase += f / RATE;
      const env = Math.min(1, t / v.attack) * Math.pow(1 - i / n, 2);
      // Noise is sample-and-held at f so its pitch can glide too.
      let s;
      if (v.wave === 'noise') {
        if (Math.floor(phase) !== held) { held = Math.floor(phase); s = noise(); v._last = s; } else s = v._last ?? 0;
      } else s = WAVES[v.wave](phase);
      buf[off + i] += s * env * v.vol;
    }
  }
  return buf;
}

function writeWav(name, buf) {
  const data = Buffer.alloc(buf.length * 2);
  buf.forEach((s, i) => data.writeInt16LE(Math.round(Math.max(-1, Math.min(1, s)) * 32000), i * 2));
  const h = Buffer.alloc(44);
  h.write('RIFF', 0); h.writeUInt32LE(36 + data.length, 4); h.write('WAVE', 8);
  h.write('fmt ', 12); h.writeUInt32LE(16, 16); h.writeUInt16LE(1, 20); h.writeUInt16LE(1, 22);
  h.writeUInt32LE(RATE, 24); h.writeUInt32LE(RATE * 2, 28); h.writeUInt16LE(2, 32); h.writeUInt16LE(16, 34);
  h.write('data', 36); h.writeUInt32LE(data.length, 40);
  writeFileSync(new URL(`${name}.wav`, OUT), Buffer.concat([h, data]));
}

// ── the sounds ──
const SFX = {
  // Placing a person: two-step "plop" up.
  place: [voice({ f0: 330, dur: 0.06, vol: 0.4 }), voice({ f0: 660, dur: 0.09, vol: 0.4, start: 0.06 })],

  // Tower fire, one per person.
  'shoot-dev': [voice({ f0: 1400, f1: 500, dur: 0.08, vol: 0.35 })], // keyboard "pew"
  'shoot-hr': [voice({ wave: 'sine', f0: 900, f1: 600, dur: 0.18, vol: 0.5, vib: 60, vibHz: 30 })], // stun warble
  'shoot-bm': [ // paper swish + briefcase thud
    voice({ wave: 'noise', f0: 9000, f1: 3000, dur: 0.12, vol: 0.3 }),
    voice({ wave: 'tri', f0: 180, f1: 90, dur: 0.1, vol: 0.5, start: 0.05 }),
  ],
  'shoot-ceo': [ // heavy power shot
    voice({ f0: 400, f1: 80, dur: 0.22, vol: 0.45, curve: 0.5 }),
    voice({ wave: 'noise', f0: 4000, f1: 800, dur: 0.15, vol: 0.25 }),
  ],

  // Monster deaths, one per creature.
  'die-bug': [voice({ wave: 'sine', f0: 900, f1: 200, dur: 0.35, vol: 0.5, vib: 40, vibHz: 12 })], // 404 Ghost fades "wooo"
  'die-ticket': [ // Bug Report crumpled up
    voice({ wave: 'noise', f0: 6000, dur: 0.05, vol: 0.35 }),
    voice({ wave: 'noise', f0: 3000, dur: 0.05, vol: 0.35, start: 0.06 }),
    voice({ wave: 'noise', f0: 4500, dur: 0.07, vol: 0.3, start: 0.12 }),
  ],
  'die-legacy': [400, 330, 260, 200, 150].map((f, i) => // Memory Leak bubbles away
    voice({ wave: 'tri', f0: f * 1.3, f1: f, dur: 0.06, vol: 0.45, start: i * 0.055 })),
  'die-deadline': [ // boss explosion
    voice({ wave: 'noise', f0: 3000, f1: 200, dur: 0.8, vol: 0.55, curve: 0.5 }),
    voice({ f0: 160, f1: 40, dur: 0.6, vol: 0.35 }),
  ],

  // A monster rings the bell at the entrance: inharmonic bell partials, long decay.
  bell: [1, 2.0, 2.76, 5.4].map((m, i) => voice({ wave: 'sine', f0: 660 * m, dur: 1.2 - i * 0.2, vol: 0.35 / (i + 1) })),

  // End of game.
  win: [523, 659, 784, 1047].map((f, i) => voice({ f0: f, dur: i === 3 ? 0.35 : 0.12, vol: 0.35, start: i * 0.12 })),
  lose: [392, 330, 262, 196].map((f, i) => voice({ wave: 'tri', f0: f, f1: f * 0.97, dur: i === 3 ? 0.5 : 0.18, vol: 0.5, start: i * 0.18 })),

  // Round 2 — keep new sounds at the end so earlier files stay byte-identical (shared noise generator).
  // A monster takes damage: short soft thwack (played often, so kept tiny).
  hit: [voice({ wave: 'noise', f0: 5000, f1: 1500, dur: 0.04, vol: 0.4 }), voice({ f0: 220, f1: 140, dur: 0.05, vol: 0.25 })],
  // Selling a person: "cha-ching" coins.
  sell: [
    voice({ f0: 1319, dur: 0.07, vol: 0.3 }),
    voice({ f0: 1760, dur: 0.18, vol: 0.3, start: 0.07 }),
    voice({ wave: 'noise', f0: 9000, dur: 0.08, vol: 0.15, start: 0.07 }),
  ],
  // AI cheat accepted: quick robot "beep-boop" arpeggio.
  cheat: [880, 1320, 660, 1760].map((f, i) => voice({ f0: f, dur: 0.06, vol: 0.3, start: i * 0.065 })),
  // Self-driving car crashes at the bell: crunch + low thud + glass tinkle.
  crash: [
    voice({ wave: 'noise', f0: 6000, f1: 400, dur: 0.7, vol: 0.6, curve: 0.4 }),
    voice({ wave: 'tri', f0: 120, f1: 40, dur: 0.5, vol: 0.6 }),
    ...[2600, 3100, 2300, 3500].map((f, i) => voice({ wave: 'sine', f0: f, dur: 0.12, vol: 0.12, start: 0.25 + i * 0.07 })),
  ],

  // Phase 3 — appended so every earlier file stays byte-identical.
  // Sword ability: a sharp metallic slash (noise swipe + high ring).
  sword: [
    voice({ wave: 'noise', f0: 9000, f1: 2500, dur: 0.16, vol: 0.45, curve: 0.6 }),
    voice({ wave: 'sine', f0: 2400, f1: 1800, dur: 0.3, vol: 0.25, start: 0.04 }),
  ],
  // Wine ability: a splash (low noise burst + bubbly blips).
  wine: [
    voice({ wave: 'noise', f0: 2500, f1: 600, dur: 0.25, vol: 0.4, curve: 0.5 }),
    ...[520, 640, 480].map((f, i) => voice({ wave: 'sine', f0: f, f1: f * 1.4, dur: 0.07, vol: 0.2, start: 0.12 + i * 0.07 })),
  ],
  // Coffee break ability: an icy "freeze" shimmer going up.
  coffee: [1047, 1319, 1568, 2093].map((f, i) => voice({ wave: 'sine', f0: f, dur: 0.22, vol: 0.18, start: i * 0.05, vib: 30, vibHz: 18 })),
  // Perk picked: a short happy two-note "ding-ding".
  perk: [voice({ wave: 'tri', f0: 784, dur: 0.09, vol: 0.4 }), voice({ wave: 'tri', f0: 1175, dur: 0.18, vol: 0.4, start: 0.09 })],
  // Warrants earned: a ticket "stamp" (thud + paper flick).
  warrant: [
    voice({ wave: 'tri', f0: 180, f1: 90, dur: 0.12, vol: 0.5 }),
    voice({ wave: 'noise', f0: 6000, f1: 3000, dur: 0.05, vol: 0.2, start: 0.1 }),
    voice({ f0: 988, dur: 0.1, vol: 0.2, start: 0.14 }),
  ],
  // Elite wave started: an ominous low siren.
  elite: [
    voice({ wave: 'square', f0: 220, f1: 330, dur: 0.35, vol: 0.3 }),
    voice({ wave: 'square', f0: 330, f1: 196, dur: 0.45, vol: 0.3, start: 0.35 }),
    voice({ wave: 'tri', f0: 55, dur: 0.8, vol: 0.4 }),
  ],
};

mkdirSync(OUT, { recursive: true });
for (const [name, voices] of Object.entries(SFX)) writeWav(name, render(voices));
console.log(`wrote ${Object.keys(SFX).length} sounds to public/assets/sfx/`);
