// Draws the self-driving car for the 'mercedes' cheat as pixel art: public/assets/sprites/car.png.
// Silver side-view car facing right with a three-pointed-star badge on the door.
// 48×48 canvas with the car in the middle, because A draws it with a square display size.
// Run: node tools/make-car.mjs
import { writeFileSync } from 'node:fs';
import { deflateSync } from 'node:zlib';

const W = 48;
const H = 48;
const TOP = 12; // car drawn on rows 12..35
const px = new Uint8Array(W * H * 4);

const C = {
  K: [0x2a, 0x2a, 0x2e], // outline
  S: [0xc8, 0xcc, 0xd2], // silver
  L: [0xe8, 0xeb, 0xef], // highlight
  D: [0x8a, 0x8f, 0x98], // shadow
  G: [0x5f, 0x96, 0xc8], // glass
  g: [0xa9, 0xd0, 0xf0], // glass shine
  T: [0x1a, 0x1a, 0x1a], // tyre
  H: [0xb0, 0xb0, 0xb4], // hub
  R: [0xd0, 0x30, 0x30], // tail light
  Y: [0xff, 0xf2, 0xa0], // headlight
  O: [0x44, 0x46, 0x4c], // badge ring + star
};

function set(x, y, c) {
  y += TOP;
  if (x < 0 || y < 0 || x >= W || y >= H) return;
  const i = (y * W + x) * 4;
  [px[i], px[i + 1], px[i + 2]] = C[c];
  px[i + 3] = 255;
}
const rect = (x0, y0, x1, y1, c) => { for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) set(x, y, c); };

// Cabin: trapezoid rows 4..10, sloped windscreens.
for (let y = 4; y <= 10; y++) {
  const k = y - 4;
  const left = 17 - k;
  const right = 31 + Math.round(k * 1.3);
  rect(left, y, right, y, 'S');
  set(left, y, 'K');
  set(right, y, 'K');
}
rect(17, 3, 31, 3, 'K'); // roof line
rect(18, 4, 30, 4, 'L'); // roof shine
// Windows (rear + front), split by the B-pillar at x 24.
for (let y = 5; y <= 10; y++) {
  const k = y - 4;
  rect(18 - k + 1, y, 23, y, 'G');
  rect(25, y, 30 + Math.round(k * 1.3) - 1, y, 'G');
}
rect(19, 6, 21, 6, 'g');
rect(26, 6, 29, 6, 'g');

// Lower body rows 11..18.
rect(2, 11, 45, 18, 'S');
rect(3, 11, 44, 11, 'L'); // shoulder line
rect(2, 17, 45, 18, 'D'); // sill shadow
rect(1, 12, 1, 17, 'K');
rect(46, 12, 46, 17, 'K');
rect(2, 10, 9, 10, 'K'); // boot line
rect(37, 10, 45, 10, 'K'); // bonnet line
rect(2, 19, 45, 19, 'K');
rect(2, 12, 3, 13, 'R'); // tail light
rect(44, 12, 45, 13, 'Y'); // headlight
rect(24, 11, 24, 17, 'D'); // door gap

// Wheels with hubs.
for (const cx of [11, 36]) {
  for (let y = -5; y <= 5; y++) {
    for (let x = -5; x <= 5; x++) {
      const d = Math.hypot(x, y);
      if (d <= 4.6) set(cx + x, 19 + y, d <= 2 ? 'H' : 'T');
    }
  }
}

// Three-pointed-star badge on the front door (7×7, centre at x 31, y 14).
const BADGE = [
  '..OOO..',
  '.O.O.O.',
  'O..O..O',
  'O..O..O',
  'O.O.O.O',
  '.OO.OO.',
  '..OOO..',
];
BADGE.forEach((row, y) => [...row].forEach((ch, x) => {
  set(28 + x, 11 + y, ch === 'O' ? 'O' : 'L');
}));

// ── PNG encoding (RGBA, no filter) ──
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
const raw = Buffer.alloc(H * (W * 4 + 1));
for (let y = 0; y < H; y++) Buffer.from(px.buffer, y * W * 4, W * 4).copy(raw, y * (W * 4 + 1) + 1);
const ihdr = Buffer.alloc(13);
ihdr.writeUInt32BE(W, 0); ihdr.writeUInt32BE(H, 4); ihdr[8] = 8; ihdr[9] = 6;
const png = Buffer.concat([
  Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
  chunk('IHDR', ihdr), chunk('IDAT', deflateSync(raw)), chunk('IEND', Buffer.alloc(0)),
]);
writeFileSync(new URL('../public/assets/sprites/car.png', import.meta.url), png);
console.log('wrote public/assets/sprites/car.png');
