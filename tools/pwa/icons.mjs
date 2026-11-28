// npm run icons: draws the app icons into public/icons/ with no image library.
// The mark is the favicon's little crenellated tower: flat rectangles on a 16-unit grid, in the interface colours.
import { mkdirSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { deflateSync } from 'node:zlib';

const CREAM = [0xf4, 0xef, 0xe6];
const VERMILION = [0xc8, 0x55, 0x3d];
const SHADE = [0xa3, 0x40, 0x2c];
const INK = [0x2a, 0x2a, 0x33];

// [x, y, width, height, colour] on a 16×16 grid, painted in order.
const SHAPES = [
  [5, 3, 1, 3, VERMILION], [7, 3, 2, 3, VERMILION], [10, 3, 1, 3, VERMILION], // battlements
  [5, 4, 6, 2, VERMILION], // parapet
  [6, 6, 4, 7, VERMILION], // shaft
  [8, 6, 2, 7, SHADE], // the shaded right face, as the game shades its +x faces
  [10, 4, 1, 2, SHADE],
  [7.5, 10.5, 1, 2.5, INK], // door
  [7.5, 7.5, 1, 1, INK], // window
  [4, 13, 8, 0.6, INK], // ground line
];

/** Colour of a point on the 16-unit grid; `scale` shrinks the mark about the centre (maskable safe zone). */
function sample(u, v, scale) {
  const x = (u - 8) / scale + 8, y = (v - 8) / scale + 8;
  let c = CREAM;
  for (const [sx, sy, w, h, colour] of SHAPES) if (x >= sx && x < sx + w && y >= sy && y < sy + h) c = colour;
  return c;
}

/** RGBA pixels for a square icon, 4×4 supersampled so the edges are smooth at any size. */
function draw(size, scale) {
  const px = Buffer.alloc(size * size * 4);
  const n = 4;
  for (let j = 0; j < size; j++)
    for (let i = 0; i < size; i++) {
      let r = 0, g = 0, b = 0;
      for (let sj = 0; sj < n; sj++)
        for (let si = 0; si < n; si++) {
          const c = sample(((i + (si + 0.5) / n) / size) * 16, ((j + (sj + 0.5) / n) / size) * 16, scale);
          r += c[0]; g += c[1]; b += c[2];
        }
      const o = (j * size + i) * 4;
      px[o] = Math.round(r / (n * n)); px[o + 1] = Math.round(g / (n * n)); px[o + 2] = Math.round(b / (n * n)); px[o + 3] = 255;
    }
  return px;
}

const CRC = new Uint32Array(256).map((_, n) => {
  let c = n;
  for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
  return c >>> 0;
});
function crc32(buf) {
  let c = 0xffffffff;
  for (const byte of buf) c = CRC[(c ^ byte) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}
function chunk(type, data) {
  const body = Buffer.concat([Buffer.from(type, 'ascii'), data]);
  const out = Buffer.alloc(body.length + 8);
  out.writeUInt32BE(data.length, 0);
  body.copy(out, 4);
  out.writeUInt32BE(crc32(body), body.length + 4);
  return out;
}
/** Encode RGBA pixels as an 8-bit truecolour PNG. */
function png(size, px) {
  const head = Buffer.alloc(13);
  head.writeUInt32BE(size, 0); head.writeUInt32BE(size, 4);
  head[8] = 8; head[9] = 6;
  const raw = Buffer.alloc((size * 4 + 1) * size);
  for (let y = 0; y < size; y++) px.copy(raw, y * (size * 4 + 1) + 1, y * size * 4, (y + 1) * size * 4);
  return Buffer.concat([Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]), chunk('IHDR', head), chunk('IDAT', deflateSync(raw, { level: 9 })), chunk('IEND', Buffer.alloc(0))]);
}

const hex = (c) => `#${c.map((v) => v.toString(16).padStart(2, '0')).join('')}`;
const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 16 16"><rect width="16" height="16" fill="${hex(CREAM)}"/>${SHAPES.map(([x, y, w, h, c]) => `<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="${hex(c)}"/>`).join('')}</svg>\n`;

const dir = resolve('public/icons');
mkdirSync(dir, { recursive: true });
// The plain icons fill the square a little more; the maskable one keeps the mark inside the central safe zone.
const files = [['icon-192.png', 192, 1.25], ['icon-512.png', 512, 1.25], ['maskable-512.png', 512, 0.85], ['apple-touch-icon.png', 180, 1.1]];
for (const [name, size, scale] of files) writeFileSync(resolve(dir, name), png(size, draw(size, scale)));
writeFileSync(resolve(dir, 'icon.svg'), svg);
console.log(`wrote ${files.length} PNG icons and icon.svg to ${dir}`);
