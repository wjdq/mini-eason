// Generates a crisp 512x512 RGBA PNG app icon of Mini Eason (curly afro + smiling face + golden mic)
// using pure Node.js built-in zlib so no external image library is required.
import fs from "node:fs";
import path from "node:path";
import zlib from "node:zlib";

const SIZE = 512;
const data = Buffer.alloc(SIZE * SIZE * 4, 0);

function blendPx(x, y, r, g, b, a) {
  if (x < 0 || y < 0 || x >= SIZE || y >= SIZE || a <= 0) return;
  const idx = (y * SIZE + x) * 4;
  const srcA = a / 255;
  const dstA = data[idx + 3] / 255;
  const outA = srcA + dstA * (1 - srcA);
  if (outA <= 0) return;
  data[idx] = Math.round((r * srcA + data[idx] * dstA * (1 - srcA)) / outA);
  data[idx + 1] = Math.round((g * srcA + data[idx + 1] * dstA * (1 - srcA)) / outA);
  data[idx + 2] = Math.round((b * srcA + data[idx + 2] * dstA * (1 - srcA)) / outA);
  data[idx + 3] = Math.round(outA * 255);
}

function drawCircle(cx, cy, radius, r, g, b, a = 255) {
  const minX = Math.max(0, Math.floor(cx - radius - 1));
  const maxX = Math.min(SIZE - 1, Math.ceil(cx + radius + 1));
  const minY = Math.max(0, Math.floor(cy - radius - 1));
  const maxY = Math.min(SIZE - 1, Math.ceil(cy + radius + 1));
  for (let y = minY; y <= maxY; y++) {
    for (let x = minX; x <= maxX; x++) {
      const dist = Math.hypot(x + 0.5 - cx, y + 0.5 - cy);
      if (dist <= radius - 0.5) {
        blendPx(x, y, r, g, b, a);
      } else if (dist < radius + 0.5) {
        const cov = radius + 0.5 - dist;
        blendPx(x, y, r, g, b, Math.round(a * cov));
      }
    }
  }
}

function drawRoundedRect(x0, y0, w, h, rad, r, g, b, a = 255) {
  for (let y = Math.floor(y0); y < Math.ceil(y0 + h); y++) {
    for (let x = Math.floor(x0); x < Math.ceil(x0 + w); x++) {
      const dx = Math.max(x0 + rad - (x + 0.5), 0, x + 0.5 - (x0 + w - rad));
      const dy = Math.max(y0 + rad - (y + 0.5), 0, y + 0.5 - (y0 + h - rad));
      const dist = Math.hypot(dx, dy);
      if (dist <= rad - 0.5) {
        blendPx(x, y, r, g, b, a);
      } else if (dist < rad + 0.5) {
        blendPx(x, y, r, g, b, Math.round(a * (rad + 0.5 - dist)));
      }
    }
  }
}

// Warm midnight-violet rounded app badge background
drawRoundedRect(24, 24, 464, 464, 110, 34, 28, 52, 255);
// Subtle warm spotlight behind head
drawCircle(256, 250, 190, 68, 50, 96, 170);

// Mini suit shoulders
drawCircle(256, 445, 118, 45, 42, 66, 255);
drawCircle(256, 405, 44, 246, 242, 236, 255);
// Cute red bow tie / collar pop
drawCircle(238, 392, 16, 234, 84, 102, 255);
drawCircle(274, 392, 16, 234, 84, 102, 255);
drawCircle(256, 392, 11, 255, 130, 140, 255);

// Iconic puffy curly afro hair
const curls = [
  [256, 155, 92],
  [168, 172, 76],
  [344, 172, 76],
  [126, 238, 66],
  [386, 238, 66],
  [200, 118, 68],
  [312, 118, 68],
  [152, 302, 54],
  [360, 302, 54],
];
for (const [cx, cy, rad] of curls) {
  drawCircle(cx, cy, rad, 28, 22, 26, 255);
}
// Hair highlights
const hiCurls = [
  [208, 128, 26],
  [292, 134, 24],
  [152, 188, 22],
  [348, 190, 20],
];
for (const [cx, cy, rad] of hiCurls) {
  drawCircle(cx, cy, rad, 64, 52, 58, 160);
}

// Face
drawCircle(256, 276, 98, 255, 220, 188, 255);
// Front bangs
drawCircle(206, 198, 34, 28, 22, 26, 255);
drawCircle(256, 188, 36, 28, 22, 26, 255);
drawCircle(306, 198, 34, 28, 22, 26, 255);

// Rosy cheeks
drawCircle(198, 298, 20, 255, 140, 145, 150);
drawCircle(314, 298, 20, 255, 140, 145, 150);

// Expressive twinkling eyes
drawCircle(218, 268, 15, 28, 24, 30, 255);
drawCircle(294, 268, 15, 28, 24, 30, 255);
drawCircle(223, 262, 5.5, 255, 255, 255, 255);
drawCircle(299, 262, 5.5, 255, 255, 255, 255);

// Big happy singing smile
drawCircle(256, 314, 24, 214, 72, 92, 255);
drawRoundedRect(228, 290, 56, 24, 4, 255, 220, 188, 255);

// Golden microphone held on the right
drawRoundedRect(354, 344, 24, 88, 10, 72, 78, 98, 255);
drawCircle(366, 326, 36, 255, 206, 84, 255);
drawCircle(358, 316, 11, 255, 242, 186, 210);

// Minimal PNG encoder
function crc32(buf) {
  let c = 0xffffffff;
  for (let i = 0; i < buf.length; i++) {
    c ^= buf[i];
    for (let k = 0; k < 8; k++) {
      c = (c >>> 1) ^ (0xedb88320 & -(c & 1));
    }
  }
  return (c ^ 0xffffffff) >>> 0;
}

function makeChunk(type, chunkData) {
  const len = Buffer.alloc(4);
  len.writeUInt32BE(chunkData.length, 0);
  const typeBuf = Buffer.from(type, "ascii");
  const crcBuf = Buffer.alloc(4);
  crcBuf.writeUInt32BE(crc32(Buffer.concat([typeBuf, chunkData])), 0);
  return Buffer.concat([len, typeBuf, chunkData, crcBuf]);
}

const rawRows = Buffer.alloc((SIZE * 4 + 1) * SIZE);
for (let y = 0; y < SIZE; y++) {
  rawRows[y * (SIZE * 4 + 1)] = 0; // filter none
  data.copy(rawRows, y * (SIZE * 4 + 1) + 1, y * SIZE * 4, (y + 1) * SIZE * 4);
}
const compressed = zlib.deflateSync(rawRows);
const ihdr = Buffer.alloc(13);
ihdr.writeUInt32BE(SIZE, 0);
ihdr.writeUInt32BE(SIZE, 4);
ihdr[8] = 8; // bit depth
ihdr[9] = 6; // RGBA
ihdr[10] = 0;
ihdr[11] = 0;
ihdr[12] = 0;

const png = Buffer.concat([
  Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]),
  makeChunk("IHDR", ihdr),
  makeChunk("IDAT", compressed),
  makeChunk("IEND", Buffer.alloc(0)),
]);

const outPath = path.resolve("src-tauri/icons/app-icon-source.png");
fs.mkdirSync(path.dirname(outPath), { recursive: true });
fs.writeFileSync(outPath, png);
console.log("Generated source icon:", outPath);
