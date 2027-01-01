// Writes icons/icon-192.png and icon-512.png without dependencies.
// Full-bleed background and a glyph inside the maskable safe zone (central 80%).
import { writeFileSync, mkdirSync } from 'node:fs';
import { deflateSync, crc32 } from 'node:zlib';

const NAVY = [31, 42, 68], WHITE = [255, 255, 255], RED = [214, 40, 40], GOLD = [252, 191, 73];

function colour(x, y) { // x, y in 0..1
  const dx = x - 0.5, dy = y - 0.45;
  const r = Math.hypot(dx, dy);
  const angle = Math.atan2(dy, dx) * 180 / Math.PI;
  const ring = r > 0.13 && r < 0.22 && !(angle > -45 && angle < 0);
  const bar = x > 0.5 && x < 0.72 && y > 0.44 && y < 0.53;
  if (ring || bar) return WHITE;
  if (x > 0.32 && x < 0.68) {
    if (y > 0.72 && y < 0.755) return RED;
    if (y >= 0.755 && y < 0.79) return GOLD;
  }
  return NAVY;
}

function chunk(type, data) {
  const body = Buffer.concat([Buffer.from(type), data]);
  const out = Buffer.alloc(data.length + 12);
  out.writeUInt32BE(data.length, 0);
  body.copy(out, 4);
  out.writeUInt32BE(crc32(body), data.length + 8);
  return out;
}

function png(size) {
  const raw = Buffer.alloc((size * 3 + 1) * size);
  for (let py = 0; py < size; py++) {
    for (let px = 0; px < size; px++) {
      const sum = [0, 0, 0];
      for (let s = 0; s < 16; s++) {
        colour((px + (s % 4 + 0.5) / 4) / size, (py + (Math.floor(s / 4) + 0.5) / 4) / size).forEach((v, i) => { sum[i] += v; });
      }
      sum.forEach((v, i) => { raw[py * (size * 3 + 1) + 1 + px * 3 + i] = Math.round(v / 16); });
    }
  }
  const head = Buffer.alloc(13);
  head.writeUInt32BE(size, 0);
  head.writeUInt32BE(size, 4);
  head.set([8, 2, 0, 0, 0], 8);
  return Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk('IHDR', head), chunk('IDAT', deflateSync(raw)), chunk('IEND', Buffer.alloc(0))]);
}

mkdirSync(new URL('../icons/', import.meta.url), { recursive: true });
for (const size of [192, 512]) writeFileSync(new URL(`../icons/icon-${size}.png`, import.meta.url), png(size));
