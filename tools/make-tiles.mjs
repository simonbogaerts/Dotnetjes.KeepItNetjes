// Draws the six 32×32 map tiles for the tile-built maps (phase 3, plan C Task C9):
// public/assets/sprites/tile-{floor,path,wall,furniture,spawn,bell}.png
// Floor, path and wall repeat seamlessly; furniture reads as "blocked"; the bell matches the old one.
// Run: node tools/make-tiles.mjs
import { writeFileSync } from 'node:fs';
import { deflateSync } from 'node:zlib';

const S = 32;

const PALETTE = {
  // wood floor
  w1: [0x8a, 0x58, 0x32], w2: [0x7a, 0x4b, 0x2a], w3: [0x6a, 0x40, 0x23], wl: [0x9a, 0x66, 0x3c], ws: [0x55, 0x33, 0x1c],
  // carpet path
  c1: [0xb3, 0x24, 0x2a], c2: [0x9e, 0x1e, 0x24], cg: [0xd8, 0xa8, 0x3c], cd: [0x86, 0x18, 0x1d],
  // brick wall
  b1: [0x9b, 0x2f, 0x26], b2: [0x8a, 0x28, 0x21], bh: [0xb0, 0x3c, 0x30], bm: [0x5a, 0x3a, 0x30],
  // furniture (crate)
  k0: [0x2a, 0x18, 0x0e], k1: [0x5c, 0x3a, 0x1f], k2: [0x4a, 0x2e, 0x18], kl: [0x74, 0x4c, 0x2a], sh: [0x3e, 0x26, 0x14],
  // spawn (doorway)
  d0: [0x16, 0x10, 0x0c], d1: [0x2c, 0x20, 0x18], df: [0x6e, 0x4a, 0x2a], dl: [0x8c, 0x62, 0x3a],
  // bell
  y1: [0xf2, 0xc2, 0x3a], y2: [0xd4, 0x9a, 0x22], y3: [0xa8, 0x74, 0x14], yl: [0xff, 0xe6, 0x8a], yk: [0x5a, 0x3c, 0x08],
};

function tile(draw) {
  const px = new Uint8Array(S * S * 4);
  const set = (x, y, c) => {
    if (x < 0 || y < 0 || x >= S || y >= S) return;
    const i = (y * S + x) * 4;
    [px[i], px[i + 1], px[i + 2]] = PALETTE[c];
    px[i + 3] = 255;
  };
  const rect = (x0, y0, x1, y1, c) => { for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) set(x, y, c); };
  draw({ set, rect });
  return px;
}

// Wooden planks, 8 px tall, seams staggered per row; seamless in both directions.
function floor({ set, rect }) {
  const shades = ['w1', 'w2', 'w1', 'w3'];
  for (let row = 0; row < 4; row++) {
    const y0 = row * 8;
    rect(0, y0, S - 1, y0 + 7, shades[row]);
    rect(0, y0, S - 1, y0, 'wl'); // top highlight
    rect(0, y0 + 7, S - 1, y0 + 7, 'ws'); // gap between planks
    const seam = (row * 12) % S; // staggered end joint
    rect(seam, y0, seam, y0 + 6, 'ws');
    set((seam + 5) % S, y0 + 3, 'ws'); // nail / grain dots
    set((seam + 19) % S, y0 + 4, 'w3');
  }
}

// Red carpet with a small gold diamond every 8 px; no border, so it runs on seamlessly.
function path({ set, rect }) {
  rect(0, 0, S - 1, S - 1, 'c1');
  for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) if ((x + y) % 4 === 0) set(x, y, 'c2');
  for (let cy = 4; cy < S; cy += 8) {
    for (let cx = 4; cx < S; cx += 8) {
      set(cx, cy - 1, 'cg'); set(cx - 1, cy, 'cg'); set(cx + 1, cy, 'cg'); set(cx, cy + 1, 'cg');
      set(cx, cy, 'cd');
    }
  }
}

// Red bricks 16×8 with mortar, every other row offset by half a brick.
function wall({ rect }) {
  rect(0, 0, S - 1, S - 1, 'bm');
  for (let row = 0; row < 4; row++) {
    const y0 = row * 8;
    const off = row % 2 ? 8 : 0;
    for (let bx = -16; bx < S; bx += 16) {
      const x0 = bx + off;
      rect(Math.max(0, x0), y0, Math.min(S - 1, x0 + 14), y0 + 6, (row + bx / 16) % 2 ? 'b1' : 'b2');
      rect(Math.max(0, x0), y0, Math.min(S - 1, x0 + 14), y0, 'bh');
    }
  }
}

// Wooden crate on the floor: dark outline, planks, a cross brace and a shadow — clearly "blocked".
function furniture(api) {
  floor(api);
  const { rect, set } = api;
  rect(4, 26, 29, 29, 'sh'); // shadow
  rect(2, 2, 28, 27, 'k0'); // outline
  rect(3, 3, 27, 26, 'k1');
  for (let y = 9; y <= 21; y += 6) rect(3, y, 27, y, 'k2'); // plank lines
  rect(3, 3, 27, 4, 'kl'); // top edge light
  for (let i = 0; i <= 23; i++) { set(3 + i, 3 + i, 'k2'); set(4 + i, 3 + i, 'k2'); } // brace
  rect(3, 3, 5, 26, 'k2'); rect(25, 3, 27, 26, 'k2'); // corner posts
}

// Dark doorway (where trouble comes in) with a wooden frame, on carpet.
function spawn(api) {
  path(api);
  const { rect } = api;
  rect(4, 2, 27, 29, 'df'); // frame
  rect(5, 2, 26, 3, 'dl');
  rect(7, 5, 24, 29, 'd0'); // opening
  rect(8, 6, 23, 8, 'd1');
}

// Golden service bell on the carpet (dome, rim, button), matching the old round bell.
function bell(api) {
  path(api);
  const { rect, set } = api;
  const cx = 15.5;
  for (let y = 9; y <= 22; y++) {
    const r = Math.sqrt(Math.max(0, 11 * 11 - (y - 22) * (y - 22) * 0.95));
    for (let x = Math.ceil(cx - r); x <= Math.floor(cx + r); x++) {
      const edge = x <= cx - r + 1 || x >= cx + r - 1 || y === 9;
      set(x, y, edge ? 'y3' : x < cx - 2 ? 'yl' : x < cx + 3 ? 'y1' : 'y2');
    }
  }
  rect(4, 23, 27, 25, 'y3'); // rim
  rect(5, 23, 26, 23, 'y1');
  rect(3, 26, 28, 26, 'yk'); // base shadow
  rect(14, 6, 17, 8, 'y2'); // button
  rect(14, 6, 17, 6, 'yl');
  set(9, 13, 'yl'); set(10, 12, 'yl'); set(9, 14, 'yl'); // shine
}

// ── PNG encoding (RGBA, no filter) — same as tools/make-car.mjs ──
const crcTable = Array.from({ length: 256 }, (_, n) => {
  let c = n;
  for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
  return c >>> 0;
});
const crc = (buf) => { let c = 0xffffffff; for (const b of buf) c = crcTable[(c ^ b) & 0xff] ^ (c >>> 8); return (c ^ 0xffffffff) >>> 0; };
function chunk(type, data) {
  const len = Buffer.alloc(4); len.writeUInt32BE(data.length);
  const td = Buffer.concat([Buffer.from(type), data]);
  const c = Buffer.alloc(4); c.writeUInt32BE(crc(td));
  return Buffer.concat([len, td, c]);
}
function png(px) {
  const raw = Buffer.alloc(S * (S * 4 + 1));
  for (let y = 0; y < S; y++) Buffer.from(px.buffer, y * S * 4, S * 4).copy(raw, y * (S * 4 + 1) + 1);
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(S, 0); ihdr.writeUInt32BE(S, 4); ihdr[8] = 8; ihdr[9] = 6;
  return Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    chunk('IHDR', ihdr), chunk('IDAT', deflateSync(raw)), chunk('IEND', Buffer.alloc(0)),
  ]);
}

const TILES = { floor, path, wall, furniture, spawn, bell };
for (const [name, draw] of Object.entries(TILES)) {
  const file = `../public/assets/sprites/tile-${name}.png`;
  writeFileSync(new URL(file, import.meta.url), png(tile(draw)));
  console.log(`wrote public/assets/sprites/tile-${name}.png`);
}
