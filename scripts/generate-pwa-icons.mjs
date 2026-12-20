import { mkdirSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";
import { deflateSync } from "node:zlib";

function crc32(buf) {
  let c = 0xffffffff;
  for (let i = 0; i < buf.length; i += 1) {
    c ^= buf[i];
    for (let k = 0; k < 8; k += 1) {
      c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    }
  }
  return (c ^ 0xffffffff) >>> 0;
}

function pngChunk(type, data) {
  const len = Buffer.alloc(4);
  len.writeUInt32BE(data.length, 0);
  const typeBuf = Buffer.from(type, "ascii");
  const crcBuf = Buffer.alloc(4);
  crcBuf.writeUInt32BE(crc32(Buffer.concat([typeBuf, data])), 0);
  return Buffer.concat([len, typeBuf, data, crcBuf]);
}

function encodePng(width, height, rgba) {
  const signature = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]);
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(width, 0);
  ihdr.writeUInt32BE(height, 4);
  ihdr[8] = 8; // bit depth
  ihdr[9] = 6; // RGBA
  ihdr[10] = 0;
  ihdr[11] = 0;
  ihdr[12] = 0;

  const stride = width * 4 + 1;
  const raw = Buffer.alloc(stride * height);
  for (let y = 0; y < height; y += 1) {
    const rowStart = y * stride;
    raw[rowStart] = 0;
    rgba.copy(raw, rowStart + 1, y * width * 4, (y + 1) * width * 4);
  }
  const compressed = deflateSync(raw, { level: 9 });
  return Buffer.concat([
    signature,
    pngChunk("IHDR", ihdr),
    pngChunk("IDAT", compressed),
    pngChunk("IEND", Buffer.alloc(0)),
  ]);
}

function distToSegment(px, py, ax, ay, bx, by) {
  const vx = bx - ax;
  const vy = by - ay;
  const wx = px - ax;
  const wy = py - ay;
  const lenSq = vx * vx + vy * vy;
  const t = lenSq === 0 ? 0 : Math.max(0, Math.min(1, (wx * vx + wy * vy) / lenSq));
  const dx = px - (ax + t * vx);
  const dy = py - (ay + t * vy);
  return Math.hypot(dx, dy);
}

function drawMediloIcon(size, maskable = false) {
  const buf = Buffer.alloc(size * size * 4);
  const bg = [14, 107, 97, 255]; // #0e6b61
  const stroke = [245, 247, 242, 255]; // #f5f7f2
  const accent = [247, 231, 200, 255]; // #f7e7c8

  const pad = maskable ? size * 0.2 : size * 0.12;
  const inner = size - pad * 2;
  const mapX = (u) => pad + u * inner;
  const mapY = (v) => pad + v * inner;
  const strokeHalf = Math.max(2, inner * 0.055);
  const cornerRadius = maskable ? 0 : size * 0.22;

  const segs = [
    [mapX(0.12), mapY(0.76), mapX(0.12), mapY(0.32)],
    [mapX(0.12), mapY(0.32), mapX(0.31), mapY(0.56)],
    [mapX(0.31), mapY(0.56), mapX(0.5), mapY(0.32)],
    [mapX(0.5), mapY(0.32), mapX(0.69), mapY(0.56)],
    [mapX(0.69), mapY(0.56), mapX(0.88), mapY(0.32)],
    [mapX(0.88), mapY(0.32), mapX(0.88), mapY(0.76)],
  ];
  const dotX = mapX(0.5);
  const dotY = mapY(0.14);
  const dotR = inner * 0.065;

  for (let y = 0; y < size; y += 1) {
    for (let x = 0; x < size; x += 1) {
      const idx = (y * size + x) * 4;

      if (!maskable && cornerRadius > 0) {
        const cx = Math.min(Math.max(x, cornerRadius), size - cornerRadius - 1);
        const cy = Math.min(Math.max(y, cornerRadius), size - cornerRadius - 1);
        const dCorner = Math.hypot(x - cx, y - cy);
        if (dCorner > cornerRadius) {
          buf[idx] = 0;
          buf[idx + 1] = 0;
          buf[idx + 2] = 0;
          buf[idx + 3] = 0;
          continue;
        }
      }

      let color = bg;
      let minD = Infinity;
      for (const [ax, ay, bx, by] of segs) {
        minD = Math.min(minD, distToSegment(x + 0.5, y + 0.5, ax, ay, bx, by));
      }
      if (minD <= strokeHalf) {
        color = stroke;
      } else if (Math.hypot(x + 0.5 - dotX, y + 0.5 - dotY) <= dotR) {
        color = accent;
      }

      buf[idx] = color[0];
      buf[idx + 1] = color[1];
      buf[idx + 2] = color[2];
      buf[idx + 3] = color[3];
    }
  }
  return encodePng(size, size, buf);
}

const outDir = resolve(process.cwd(), "frontend/public");
mkdirSync(outDir, { recursive: true });
writeFileSync(resolve(outDir, "pwa-192x192.png"), drawMediloIcon(192, false));
writeFileSync(resolve(outDir, "pwa-512x512.png"), drawMediloIcon(512, false));
writeFileSync(resolve(outDir, "pwa-maskable-512x512.png"), drawMediloIcon(512, true));
writeFileSync(resolve(outDir, "apple-touch-icon.png"), drawMediloIcon(180, true));
console.log("[pwa] generated 192x192, 512x512, maskable-512x512, and 180x180 PNG icons in frontend/public/");
