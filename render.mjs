// render.mjs — draws "Thursday 3 December 2026", a one-day-in-news front page:
// a dark masthead, a numbers strip, 13 numbered flat-vector editorial scenes,
// a pinned world map, a dense "also" list and a footer — and writes entry.png
// (1024x1024, RGB, no dependencies, no network).
//
// Everything is drawn in code with Node built-ins only: a hand-written
// single-stroke vector font (smooth lines, NOT a pixel font), flat-vector
// illustrations (rects, circles, polygons — drawings, not photos), and a
// hand-written PNG encoder. Fully deterministic: no randomness, no clock, no
// environment variables, no filesystem ordering, no timestamps in the image.
// Run: node render.mjs

import { writeFileSync } from "node:fs";
import { deflateSync } from "node:zlib";

// ---------------------------------------------------------------- PNG encoder

function crc32(buf) {
  let table = crc32.table;
  if (!table) {
    table = crc32.table = new Int32Array(256);
    for (let n = 0; n < 256; n++) {
      let c = n;
      for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
      table[n] = c;
    }
  }
  let c = 0xffffffff;
  for (let i = 0; i < buf.length; i++) c = table[(c ^ buf[i]) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}

function chunk(type, data) {
  const out = Buffer.alloc(8 + data.length + 4);
  out.writeUInt32BE(data.length, 0);
  out.write(type, 4, "ascii");
  data.copy(out, 8);
  out.writeUInt32BE(
    crc32(Buffer.concat([Buffer.from(type, "ascii"), data])),
    8 + data.length,
  );
  return out;
}

function encodePNG(width, height, rgb) {
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(width, 0);
  ihdr.writeUInt32BE(height, 4);
  ihdr[8] = 8; // bit depth
  ihdr[9] = 2; // color type 2 = RGB
  ihdr[10] = 0; // compression
  ihdr[11] = 0; // filter
  ihdr[12] = 0; // interlace
  const stride = width * 3 + 1;
  const raw = Buffer.alloc(height * stride);
  for (let y = 0; y < height; y++) {
    raw[y * stride] = 0; // filter type 0 (None) on every row
    Buffer.from(rgb.buffer, y * width * 3, width * 3).copy(raw, y * stride + 1);
  }
  const idat = deflateSync(raw, { level: 9 });
  return Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    chunk("IHDR", ihdr),
    chunk("IDAT", idat),
    chunk("IEND", Buffer.alloc(0)),
  ]);
}

// ---------------------------------------------------------------- canvas

const W = 1024;
const H = 1024;

// Palette.
const PAPER = [245, 241, 232]; // #F5F1E8
const INK = [20, 17, 14]; // #14110E
const RED = [140, 28, 19]; // #8C1C13
const GRAY = [90, 84, 76]; // #5A544C
const NAVY = [20, 33, 61]; // #14213D
const NAVY2 = [30, 50, 88]; // #1E3258
const GOLD = [201, 162, 39]; // #C9A227
const BLUE = [29, 78, 137]; // #1D4E89
const TEAL = [14, 124, 123]; // #0E7C7B
const BROWN = [122, 74, 33]; // #7A4A21
const GREEN = [46, 107, 52]; // #2E6B34
const PURPLE = [107, 63, 160]; // #6B3FA0
const RUST = [180, 85, 31]; // #B4551F
const SKY = [191, 217, 232]; // #BFD9E8
const SKY2 = [220, 233, 242]; // #DCE9F2
const SAND = [232, 220, 192]; // #E8DCC0
const SEA = [70, 130, 170]; // #4682AA
const SEA2 = [45, 95, 140]; // #2D5F8C
const WHITE = [255, 255, 255];
const CREAM = [250, 246, 236]; // #FAF6EC
const ORANGE = [230, 126, 34]; // #E67E22
const FIRE = [242, 175, 41]; // #F2AF29
const SMOKE = [60, 60, 66]; // #3C3C42
const SMOKE2 = [96, 96, 104]; // #606068

const px = new Uint8Array(W * H * 3);

function fillRect(x, y, w, h, c) {
  const x0 = Math.max(0, Math.floor(x));
  const y0 = Math.max(0, Math.floor(y));
  const x1 = Math.min(W, Math.ceil(x + w));
  const y1 = Math.min(H, Math.ceil(y + h));
  for (let yy = y0; yy < y1; yy++) {
    let o = (yy * W + x0) * 3;
    for (let xx = x0; xx < x1; xx++) {
      px[o] = c[0];
      px[o + 1] = c[1];
      px[o + 2] = c[2];
      o += 3;
    }
  }
}

function setPx(x, y, c) {
  const xi = Math.floor(x);
  const yi = Math.floor(y);
  if (xi < 0 || xi >= W || yi < 0 || yi >= H) return;
  const o = (yi * W + xi) * 3;
  px[o] = c[0];
  px[o + 1] = c[1];
  px[o + 2] = c[2];
}

// Thick straight segment: every pixel whose distance to the segment is
// at most w/2. Squared distances only, no sqrt.
function seg(x0, y0, x1, y1, w, c) {
  const r = w / 2;
  const r2 = r * r;
  const dx = x1 - x0;
  const dy = y1 - y0;
  const len2 = dx * dx + dy * dy;
  const bx0 = Math.max(0, Math.floor(Math.min(x0, x1) - r - 1));
  const by0 = Math.max(0, Math.floor(Math.min(y0, y1) - r - 1));
  const bx1 = Math.min(W - 1, Math.ceil(Math.max(x0, x1) + r + 1));
  const by1 = Math.min(H - 1, Math.ceil(Math.max(y0, y1) + r + 1));
  for (let yy = by0; yy <= by1; yy++) {
    for (let xx = bx0; xx <= bx1; xx++) {
      let t = len2 === 0 ? 0 : ((xx - x0) * dx + (yy - y0) * dy) / len2;
      if (t < 0) t = 0;
      else if (t > 1) t = 1;
      const qx = x0 + t * dx - xx;
      const qy = y0 + t * dy - yy;
      if (qx * qx + qy * qy <= r2) setPx(xx, yy, c);
    }
  }
}

function polyline(pts, w, c, closed) {
  for (let i = 0; i + 1 < pts.length; i++) {
    seg(pts[i][0], pts[i][1], pts[i + 1][0], pts[i + 1][1], w, c);
  }
  if (closed && pts.length > 2) {
    const a = pts[pts.length - 1];
    const b = pts[0];
    seg(a[0], a[1], b[0], b[1], w, c);
  }
}

// Even-odd scanline polygon fill.
function fillPoly(pts, c) {
  let minY = Infinity;
  let maxY = -Infinity;
  for (const p of pts) {
    if (p[1] < minY) minY = p[1];
    if (p[1] > maxY) maxY = p[1];
  }
  minY = Math.max(0, Math.floor(minY));
  maxY = Math.min(H - 1, Math.ceil(maxY));
  for (let y = minY; y <= maxY; y++) {
    const xs = [];
    for (let i = 0; i < pts.length; i++) {
      const a = pts[i];
      const b = pts[(i + 1) % pts.length];
      if ((a[1] <= y && b[1] > y) || (b[1] <= y && a[1] > y)) {
        xs.push(a[0] + ((y - a[1]) * (b[0] - a[0])) / (b[1] - a[1]));
      }
    }
    xs.sort((p, q) => p - q);
    for (let i = 0; i + 1 < xs.length; i += 2) {
      fillRect(xs[i], y, xs[i + 1] - xs[i], 1, c);
    }
  }
}

function circle(cx, cy, r, c) {
  const r2 = r * r;
  const x0 = Math.max(0, Math.floor(cx - r));
  const y0 = Math.max(0, Math.floor(cy - r));
  const x1 = Math.min(W - 1, Math.ceil(cx + r));
  const y1 = Math.min(H - 1, Math.ceil(cy + r));
  for (let y = y0; y <= y1; y++) {
    for (let x = x0; x <= x1; x++) {
      const dx = x - cx;
      const dy = y - cy;
      if (dx * dx + dy * dy <= r2) setPx(x, y, c);
    }
  }
}

// Ring (circle outline) of width w.
function ring(cx, cy, r, w, c) {
  const ro = r + w / 2;
  const ri = Math.max(0, r - w / 2);
  const x0 = Math.max(0, Math.floor(cx - ro));
  const y0 = Math.max(0, Math.floor(cy - ro));
  const x1 = Math.min(W - 1, Math.ceil(cx + ro));
  const y1 = Math.min(H - 1, Math.ceil(cy + ro));
  for (let y = y0; y <= y1; y++) {
    for (let x = x0; x <= x1; x++) {
      const dx = x - cx;
      const dy = y - cy;
      const d2 = dx * dx + dy * dy;
      if (d2 <= ro * ro && d2 >= ri * ri) setPx(x, y, c);
    }
  }
}

// Ellipse approximated by a polygon.
function ellipse(cx, cy, rx, ry, c, n) {
  const pts = [];
  const m = n || 28;
  for (let i = 0; i < m; i++) {
    const a = (i / m) * Math.PI * 2;
    pts.push([cx + Math.cos(a) * rx, cy + Math.sin(a) * ry]);
  }
  fillPoly(pts, c);
}

// Filled triangle helper.
function tri(x0, y0, x1, y1, x2, y2, c) {
  fillPoly(
    [
      [x0, y0],
      [x1, y1],
      [x2, y2],
    ],
    c,
  );
}

fillRect(0, 0, W, H, PAPER);

// ---------------------------------------------------------------- single-stroke vector font
// Every glyph is a list of strokes; every stroke is a polyline of [x, y]
// points on a 7-wide grid: cap height y 0..10, baseline y 10, x-height
// y 3.5..10, descenders to y 13. Drawn as smooth strokes, never blocks.

const FONT = {
  A: [[[0, 10], [3, 0], [6, 10]], [[1.6, 6.5], [4.4, 6.5]]],
  B: [
    [[0, 0], [0, 10]],
    [[0, 0], [3.8, 0], [5.3, 1.5], [5.3, 3.5], [3.8, 5], [0, 5]],
    [[0, 5], [3.8, 5], [5.3, 6.5], [5.3, 8.5], [3.8, 10], [0, 10]],
  ],
  C: [[[5.5, 1.5], [4, 0], [1.5, 0], [0, 1.5], [0, 8.5], [1.5, 10], [4, 10], [5.5, 8.5]]],
  D: [
    [[0, 0], [0, 10]],
    [[0, 0], [3.8, 0], [6, 2], [6, 8], [3.8, 10], [0, 10]],
  ],
  E: [
    [[5.5, 0], [0, 0], [0, 10], [5.5, 10]],
    [[0, 5], [4, 5]],
  ],
  F: [
    [[5.5, 0], [0, 0], [0, 10]],
    [[0, 5], [4, 5]],
  ],
  G: [
    [[5.5, 1.5], [4, 0], [1.5, 0], [0, 1.5], [0, 8.5], [1.5, 10], [4, 10], [5.5, 8.5], [5.5, 5], [3, 5]],
  ],
  H: [
    [[0, 0], [0, 10]],
    [[6, 0], [6, 10]],
    [[0, 5], [6, 5]],
  ],
  I: [
    [[3, 0], [3, 10]],
    [[0.5, 0], [5.5, 0]],
    [[0.5, 10], [5.5, 10]],
  ],
  J: [[[5.5, 0], [5.5, 8.5], [4, 10], [1.5, 10], [0, 8.5]]],
  K: [
    [[0, 0], [0, 10]],
    [[5.5, 0], [0, 5], [5.5, 10]],
  ],
  L: [[[0, 0], [0, 10], [5.5, 10]]],
  M: [[[0, 10], [0, 0], [3, 5], [6, 0], [6, 10]]],
  N: [[[0, 10], [0, 0], [6, 10], [6, 0]]],
  O: [[[3, 0], [1, 1], [0, 3], [0, 7], [1, 9], [3, 10], [5, 9], [6, 7], [6, 3], [5, 1], [3, 0]]],
  P: [[[0, 10], [0, 0], [3.8, 0], [5.5, 1.5], [5.5, 3.5], [3.8, 5.2], [0, 5.2]]],
  Q: [
    [[3, 0], [1, 1], [0, 3], [0, 7], [1, 9], [3, 10], [5, 9], [6, 7], [6, 3], [5, 1], [3, 0]],
    [[4, 7], [6.5, 10.5]],
  ],
  R: [
    [[0, 10], [0, 0], [3.8, 0], [5.5, 1.5], [5.5, 3.5], [3.8, 5.2], [0, 5.2]],
    [[3.8, 5.2], [6, 10]],
  ],
  S: [
    [[5.5, 1.5], [4, 0], [1.5, 0], [0, 1.5], [0, 3.5], [1.5, 5], [4, 5], [6, 6.5], [6, 8.5], [4.5, 10], [1.5, 10], [0, 8.5]],
  ],
  T: [
    [[0, 0], [6, 0]],
    [[3, 0], [3, 10]],
  ],
  U: [[[0, 0], [0, 8], [1.5, 10], [4.5, 10], [6, 8], [6, 0]]],
  V: [[[0, 0], [3, 10], [6, 0]]],
  W: [[[0, 0], [1.5, 10], [3, 5], [4.5, 10], [6, 0]]],
  X: [
    [[0, 0], [6, 10]],
    [[6, 0], [0, 10]],
  ],
  Y: [
    [[0, 0], [3, 5], [6, 0]],
    [[3, 5], [3, 10]],
  ],
  Z: [[[0, 0], [6, 0], [0, 10], [6, 10]]],
  a: [
    [[4.5, 3.5], [2.5, 3.5], [1, 5], [1, 8], [2.5, 10], [4.5, 10], [6, 8.5], [6, 5], [4.5, 3.5]],
    [[6, 3.5], [6, 10]],
  ],
  b: [
    [[1, 0], [1, 10]],
    [[1, 6], [3.5, 3.8], [5, 5.2], [5, 8], [3.5, 10], [1, 10]],
  ],
  c: [[[5.5, 5.5], [4, 3.5], [2, 3.5], [1, 5], [1, 8.5], [2, 10], [4, 10], [5.5, 8.5]]],
  d: [
    [[5, 0], [5, 10]],
    [[5, 6], [2.5, 3.8], [1, 5.2], [1, 8], [2.5, 10], [5, 10]],
  ],
  e: [
    [[5.5, 8.5], [4, 10], [2, 10], [0.5, 8.5], [0.5, 6], [2, 3.5], [4, 3.5], [5.5, 5], [5.5, 6.8], [0.5, 6.8]],
  ],
  f: [
    [[1.2, 10], [1.2, 2.5], [2.2, 1], [4.2, 1]],
    [[0.5, 6], [3.8, 6]],
  ],
  g: [
    [[4.5, 3.5], [2.5, 3.5], [1, 5], [1, 8], [2.5, 10], [4.5, 10], [6, 8.5], [6, 5.5]],
    [[6, 8.5], [6, 11], [4.5, 13], [2, 13], [1, 11.5]],
  ],
  h: [
    [[1, 0], [1, 10]],
    [[1, 6.5], [2.5, 3.8], [4.5, 4], [5.5, 5.5], [5.5, 10]],
  ],
  i: [
    [[3, 4], [3, 10]],
    [[2.6, 1.2], [3.4, 1.2]],
  ],
  j: [
    [[4, 4], [4, 11], [2.5, 13], [1, 12]],
    [[3.6, 1.2], [4.4, 1.2]],
  ],
  k: [
    [[1, 0], [1, 10]],
    [[5.5, 3.8], [1, 6.8], [5.5, 10]],
  ],
  l: [[[3, 0], [3, 10]]],
  m: [
    [[0.5, 10], [0.5, 4], [2, 3.5], [3.2, 5], [3.2, 10]],
    [[3.2, 5], [4.5, 3.5], [5.8, 5], [5.8, 10]],
  ],
  n: [[[1, 10], [1, 4], [2.5, 3.5], [4.5, 4], [5.5, 5.5], [5.5, 10]]],
  o: [[[3, 3.5], [1.5, 4.5], [1, 6.5], [1.5, 9], [3, 10], [4.5, 9], [5, 6.5], [4.5, 4.5], [3, 3.5]]],
  p: [
    [[1, 3.5], [1, 13]],
    [[1, 6], [3.5, 3.8], [5, 5.2], [5, 8], [3.5, 10], [1, 10]],
  ],
  q: [
    [[5, 3.5], [5, 13]],
    [[5, 6], [2.5, 3.8], [1, 5.2], [1, 8], [2.5, 10], [5, 10]],
  ],
  r: [
    [[1, 10], [1, 4]],
    [[1, 6.5], [2.5, 3.8], [4.5, 3.8], [5.5, 5.5]],
  ],
  s: [
    [[5, 5], [3.5, 3.5], [1.5, 3.5], [0.5, 5], [0.5, 6.2], [1.5, 7], [4, 7], [5.5, 8], [5.5, 9.5], [4, 10], [2, 10], [0.5, 8.5]],
  ],
  t: [
    [[3, 0], [3, 10]],
    [[1, 6], [5.5, 6]],
    [[3, 10], [5, 10]],
  ],
  u: [[[1, 3.5], [1, 8.5], [2.5, 10], [4, 10], [5.5, 8.5], [5.5, 3.5]]],
  v: [[[0.5, 3.5], [3, 10], [5.5, 3.5]]],
  w: [[[0.5, 3.5], [1.5, 10], [3, 6.5], [4.5, 10], [5.5, 3.5]]],
  x: [
    [[1, 3.5], [5, 10]],
    [[5, 3.5], [1, 10]],
  ],
  y: [
    [[0.5, 3.5], [3, 9], [5.5, 3.5]],
    [[3, 9], [3, 12], [1.5, 13]],
  ],
  z: [[[0.5, 3.5], [5.5, 3.5], [0.5, 10], [5.5, 10]]],
  "0": [[[3, 0], [1, 1], [0, 3], [0, 7], [1, 9], [3, 10], [5, 9], [6, 7], [6, 3], [5, 1], [3, 0]]],
  "1": [
    [[1.5, 2.5], [3, 0], [3, 10]],
    [[0.5, 10], [5.5, 10]],
  ],
  "2": [[[0.5, 2], [2, 0], [4.5, 0], [5.5, 2], [5.5, 4], [3, 7], [0.5, 10], [5.5, 10]]],
  "3": [[[0.5, 1.5], [2, 0], [4.5, 0], [5.5, 1.5], [5.5, 3.5], [4, 5], [5.5, 6.5], [5.5, 8.5], [4, 10], [2, 10], [0.5, 8.5]]],
  "4": [
    [[0, 7], [4.5, 0], [4.5, 10]],
    [[0, 7], [5.5, 7]],
  ],
  "5": [[[5.5, 0], [0.5, 0], [0.5, 4], [4, 4], [5.5, 5.5], [5.5, 8.5], [4, 10], [1.5, 10], [0.5, 8.5]]],
  "6": [[[5, 1], [3.5, 0], [1, 1.5], [0, 4], [0, 8], [1.5, 10], [4, 10], [5.5, 8], [5.5, 6], [4, 4.5], [2, 4.5], [0.5, 6]]],
  "7": [[[0.5, 0], [5.5, 0], [3, 10]]],
  "8": [
    [[3, 0], [1, 1.5], [0.5, 3], [1, 4.5], [3, 5], [5, 4.5], [5.5, 3], [5, 1.5], [3, 0]],
    [[3, 5], [1, 6], [0.5, 8], [1.5, 10], [4.5, 10], [5.5, 8], [5, 6], [3, 5]],
  ],
  "9": [
    [[0.5, 6], [1.5, 4], [3.5, 3.5], [5, 4.5], [5.5, 6.5], [4, 8.5], [2, 8.5], [0.5, 7]],
    [[5.5, 6.5], [5.5, 10], [4, 10], [2.5, 10]],
  ],
  " ": [],
  ".": [[[2.5, 9.2], [3.5, 9.2]]],
  ",": [
    [[2.5, 9.2], [3.5, 9.2]],
    [[3.5, 9.5], [2.5, 12]],
  ],
  ":": [
    [[2.5, 3], [3.5, 3]],
    [[2.5, 8], [3.5, 8]],
  ],
  ";": [
    [[2.5, 3], [3.5, 3]],
    [[2.5, 8], [3.5, 8]],
    [[3.5, 8.5], [2.5, 12]],
  ],
  "'": [[[3, 0.5], [2.2, 3.5]]],
  '"': [
    [[1.5, 0.5], [1, 3.5]],
    [[4.5, 0.5], [4, 3.5]],
  ],
  "-": [[[0.5, 6.5], [5.5, 6.5]]],
  "!": [
    [[3, 0], [3, 7.5]],
    [[2.5, 9.2], [3.5, 9.2]],
  ],
  "?": [
    [[1, 2.5], [2, 0.5], [4, 0.5], [5.5, 2], [5.5, 4], [4, 5.5], [3, 6.5], [3, 7.5]],
    [[2.5, 9.2], [3.5, 9.2]],
  ],
  "(": [[[4, 0], [2, 2.5], [2, 7.5], [4, 10]]],
  ")": [[[2, 0], [4, 2.5], [4, 7.5], [2, 10]]],
  "&": [
    [[5, 1], [4, 0], [2, 0.5], [1, 2], [2, 4], [4.5, 6], [5.5, 8], [4.5, 10], [2, 10], [0.5, 8.5], [0.5, 6.5], [2, 5.5]],
  ],
  "/": [[[5, 0], [1, 10]]],
  "%": [
    [[1.2, 0.8], [2.6, 0.8], [2.6, 2.4], [1.2, 2.4], [1.2, 0.8]],
    [[3.4, 7.6], [4.8, 7.6], [4.8, 9.2], [3.4, 9.2], [3.4, 7.6]],
    [[5.5, 0], [0.5, 10]],
  ],
  "+": [
    [[3, 3], [3, 7]],
    [[1, 5], [5, 5]],
  ],
  $: [
    [[5.5, 1.5], [4, 0], [1.5, 0], [0, 1.5], [0, 3.5], [1.5, 5], [4, 5], [6, 6.5], [6, 8.5], [4.5, 10], [1.5, 10], [0, 8.5]],
    [[3, -0.8], [3, 10.8]],
  ],
  "·": [[[2.5, 5.5], [3.5, 5.5]]],
  "—": [[[0, 5], [6, 5]]],
  "=": [
    [[0.5, 4], [5.5, 4]],
    [[0.5, 7.5], [5.5, 7.5]],
  ],
  "°": [[[1.5, 0.5], [3, 0], [4, 1], [4, 2.5], [3, 3.5], [1.5, 3.5], [0.8, 2.5], [0.8, 1.5], [1.5, 0.5]]],
  "→": [
    [[0.5, 5], [5, 5]],
    [[3.5, 3], [5, 5], [3.5, 7]],
  ],
  "•": [[[2.2, 4.5], [3.8, 4.5], [3.8, 6], [2.2, 6], [2.2, 4.5]]],
};

function assert(cond, msg) {
  if (!cond) throw new Error("layout assert failed: " + msg);
}

const ADV = 7; // advance per character, in font units
const LINE_H = 13; // line height, in font units (cap 10 + descender 3)

function textWidth(text, scale) {
  return text.length === 0 ? 0 : text.length * ADV * scale - scale;
}

function drawGlyph(ch, x, y, scale, color) {
  const g = FONT[ch];
  assert(g !== undefined, `missing glyph for ${JSON.stringify(ch)}`);
  const w = Math.max(1, scale * 1.5);
  for (const stroke of g) {
    for (let i = 0; i + 1 < stroke.length; i++) {
      seg(
        x + stroke[i][0] * scale,
        y + stroke[i][1] * scale,
        x + stroke[i + 1][0] * scale,
        y + stroke[i + 1][1] * scale,
        w,
        color,
      );
    }
    if (stroke.length === 1) {
      circle(x + stroke[0][0] * scale, y + stroke[0][1] * scale, w / 2, color);
    }
  }
}

function drawText(text, x, y, scale, color) {
  let cx = x;
  for (const ch of text) {
    drawGlyph(ch, cx, y, scale, color);
    cx += ADV * scale;
  }
}

function drawTextCentered(text, y, scale, color) {
  const w = textWidth(text, scale);
  assert(w <= W, `centered text too wide: ${text}`);
  drawText(text, Math.floor((W - w) / 2), y, scale, color);
}

function drawTextRight(text, rightX, y, scale, color) {
  drawText(text, rightX - textWidth(text, scale), y, scale, color);
}

// Greedy word wrap measured with the same advance as the renderer.
function wrap(text, maxWidth, scale, maxLines) {
  const words = text.split(" ");
  const lines = [];
  let cur = "";
  for (const wd of words) {
    const trial = cur ? cur + " " + wd : wd;
    if (textWidth(trial, scale) <= maxWidth) {
      cur = trial;
    } else {
      if (cur === "") throw new Error(`word too wide for box: ${wd}`);
      lines.push(cur);
      cur = wd;
      if (textWidth(cur, scale) > maxWidth) throw new Error(`word too wide for box: ${wd}`);
    }
  }
  if (cur) lines.push(cur);
  if (lines.length > maxLines) {
    throw new Error(`text needs ${lines.length} lines, max ${maxLines}: ${text}`);
  }
  return lines;
}

// Status tag: small filled box with white text, right-aligned at rightX.
const STATUS_COLORS = {
  CONFIRMED: GREEN,
  OFFICIAL: BLUE,
  REPORTED: RUST,
  CLAIM: PURPLE,
};

function drawStatusTag(status, rightX, y, scale) {
  const c = STATUS_COLORS[status];
  assert(c, `unknown status ${status}`);
  const pad = 4 * scale;
  const w = textWidth(status, scale) + pad * 2;
  const h = 11 * scale;
  fillRect(rightX - w, y, w, h, c);
  drawText(status, rightX - w + pad, y + 2 * scale, scale, WHITE);
  return w;
}

// ---------------------------------------------------------------- illustrations
// Flat-vector editorial drawings, all code. Each takes its box (x, y, w, h).

function flame(x, y, s) {
  tri(x - 0.55 * s, y, x, y - 1.5 * s, x + 0.55 * s, y, ORANGE);
  tri(x - 0.35 * s, y, x, y - s, x + 0.35 * s, y, FIRE);
  tri(x - 0.15 * s, y, x, y - 0.55 * s, x + 0.15 * s, y, [255, 240, 180]);
}

function smokePuff(cx, cy, r) {
  circle(cx, cy, r, SMOKE);
  circle(cx - r * 0.7, cy + r * 0.4, r * 0.75, SMOKE2);
  circle(cx + r * 0.7, cy + r * 0.35, r * 0.7, SMOKE2);
  circle(cx, cy - r * 0.6, r * 0.7, SMOKE2);
}

function windows(x, y, cols, rows, cw, ch, gap, c) {
  for (let r = 0; r < rows; r++) {
    for (let col = 0; col < cols; col++) {
      fillRect(x + col * (cw + gap), y + r * (ch + gap), cw, ch, c);
    }
  }
}

function mountain(x, y, w, h, c, snow) {
  tri(x, y + h, x + w / 2, y, x + w, y + h, c);
  if (snow) {
    tri(x + w / 2 - w * 0.14, y + h * 0.28, x + w / 2, y, x + w / 2 + w * 0.14, y + h * 0.28, WHITE);
  }
}

function waves(x, y, w, c) {
  for (let i = 0; i < 3; i++) {
    seg(x + 4, y + i * 7, x + w - 4, y + i * 7, 1.5, c);
  }
}

// 1. Kyiv — mall, golden-domed church, jets, smoke, fire.
function illoKyiv(x, y, w, h) {
  fillRect(x, y, w, h, SKY);
  circle(x + w * 0.1, y + h * 0.16, h * 0.09, [245, 214, 130]);
  // Distant blocks.
  fillRect(x + w * 0.55, y + h * 0.3, w * 0.12, h * 0.42, [168, 186, 205]);
  fillRect(x + w * 0.7, y + h * 0.22, w * 0.12, h * 0.5, [150, 170, 192]);
  fillRect(x + w * 0.84, y + h * 0.36, w * 0.12, h * 0.36, [168, 186, 205]);
  // Golden-domed church.
  fillRect(x + w * 0.2, y + h * 0.42, w * 0.1, h * 0.3, CREAM);
  ellipse(x + w * 0.25, y + h * 0.42, w * 0.055, h * 0.09, GOLD);
  seg(x + w * 0.25, y + h * 0.26, x + w * 0.25, y + h * 0.36, 2, GOLD);
  seg(x + w * 0.225, y + h * 0.3, x + w * 0.275, y + h * 0.3, 2, GOLD);
  // Mall.
  fillRect(x + w * 0.34, y + h * 0.6, w * 0.42, h * 0.26, [226, 222, 210]);
  windows(x + w * 0.37, y + h * 0.64, 6, 2, w * 0.045, h * 0.05, w * 0.012, BLUE);
  fillRect(x + w * 0.34, y + h * 0.56, w * 0.42, h * 0.04, RED);
  // Jets.
  tri(x + w * 0.08, y + h * 0.2, x + w * 0.14, y + h * 0.16, x + w * 0.1, y + h * 0.26, INK);
  tri(x + w * 0.3, y + h * 0.1, x + w * 0.36, y + h * 0.06, x + w * 0.32, y + h * 0.16, INK);
  // Smoke plume + fire over the mall.
  smokePuff(x + w * 0.62, y + h * 0.32, h * 0.13);
  smokePuff(x + w * 0.72, y + h * 0.18, h * 0.11);
  flame(x + w * 0.55, y + h * 0.6, h * 0.09);
  flame(x + w * 0.68, y + h * 0.6, h * 0.07);
  // Ground + two figures.
  fillRect(x, y + h * 0.86, w, h * 0.14, [120, 116, 108]);
  circle(x + w * 0.45, y + h * 0.9, h * 0.03, INK);
  fillRect(x + w * 0.44, y + h * 0.92, w * 0.02, h * 0.06, INK);
  circle(x + w * 0.52, y + h * 0.9, h * 0.03, INK);
  fillRect(x + w * 0.51, y + h * 0.92, w * 0.02, h * 0.06, INK);
}

// 2. Hormuz — tanker, sea mine, explosion.
function illoHormuz(x, y, w, h) {
  fillRect(x, y, w, h * 0.55, SKY2);
  fillRect(x, y + h * 0.55, w, h * 0.45, SEA);
  waves(x + w * 0.05, y + h * 0.62, w * 0.9, WHITE);
  waves(x + w * 0.1, y + h * 0.82, w * 0.8, [200, 225, 240]);
  // Tanker.
  fillRect(x + w * 0.08, y + h * 0.5, w * 0.55, h * 0.16, [150, 40, 32]);
  fillRect(x + w * 0.08, y + h * 0.46, w * 0.55, h * 0.05, [120, 30, 24]);
  fillRect(x + w * 0.52, y + h * 0.3, w * 0.12, h * 0.17, CREAM);
  windows(x + w * 0.54, y + h * 0.33, 2, 2, w * 0.03, h * 0.04, w * 0.012, INK);
  fillRect(x + w * 0.4, y + h * 0.36, w * 0.05, h * 0.11, [90, 90, 96]);
  smokePuff(x + w * 0.42, y + h * 0.26, h * 0.07);
  // Mine + blast.
  circle(x + w * 0.8, y + h * 0.66, h * 0.055, INK);
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2;
    seg(
      x + w * 0.8 + Math.cos(a) * h * 0.05,
      y + h * 0.66 + Math.sin(a) * h * 0.05,
      x + w * 0.8 + Math.cos(a) * h * 0.1,
      y + h * 0.66 + Math.sin(a) * h * 0.1,
      2,
      INK,
    );
  }
  flame(x + w * 0.8, y + h * 0.58, h * 0.09);
  flame(x + w * 0.72, y + h * 0.6, h * 0.06);
  // Sun.
  circle(x + w * 0.88, y + h * 0.12, h * 0.07, [245, 214, 130]);
}

// 3. Venezuela — plane, flag, mountains, waving figure.
function illoVenezuela(x, y, w, h) {
  fillRect(x, y, w, h, SKY);
  // Mountains.
  mountain(x - w * 0.05, y + h * 0.45, w * 0.45, h * 0.55, [90, 140, 90], false);
  mountain(x + w * 0.35, y + h * 0.35, w * 0.5, h * 0.65, [70, 120, 75], false);
  mountain(x + w * 0.72, y + h * 0.5, w * 0.4, h * 0.5, [100, 150, 100], false);
  // Plane.
  ellipse(x + w * 0.42, y + h * 0.26, w * 0.2, h * 0.06, WHITE);
  tri(x + w * 0.62, y + h * 0.26, x + w * 0.74, y + h * 0.16, x + w * 0.72, y + h * 0.28, WHITE);
  tri(x + w * 0.3, y + h * 0.26, x + w * 0.24, y + h * 0.18, x + w * 0.3, y + h * 0.22, WHITE);
  fillRect(x + w * 0.2, y + h * 0.3, w * 0.05, h * 0.05, BLUE);
  windows(x + w * 0.3, y + h * 0.24, 4, 1, w * 0.02, h * 0.025, w * 0.012, INK);
  // Flag on a pole + waving figure.
  seg(x + w * 0.78, y + h * 0.55, x + w * 0.78, y + h * 0.92, 2.5, INK);
  fillRect(x + w * 0.78, y + h * 0.55, w * 0.16, h * 0.055, [255, 204, 0]);
  fillRect(x + w * 0.78, y + h * 0.605, w * 0.16, h * 0.055, [0, 56, 147]);
  fillRect(x + w * 0.78, y + h * 0.66, w * 0.16, h * 0.055, [207, 24, 39]);
  circle(x + w * 0.86, y + h * 0.63, h * 0.012, WHITE);
  circle(x + w * 0.7, y + h * 0.82, h * 0.035, [60, 50, 40]);
  fillRect(x + w * 0.685, y + h * 0.85, w * 0.03, h * 0.1, [40, 60, 120]);
  seg(x + w * 0.7, y + h * 0.86, x + w * 0.76, y + h * 0.78, 2, [40, 60, 120]);
  fillRect(x, y + h * 0.92, w, h * 0.08, [120, 140, 90]);
}

// 4. Nvidia — capitol dome + green AI chip.
function illoNvidia(x, y, w, h) {
  fillRect(x, y, w, h, SKY2);
  // Capitol.
  fillRect(x + w * 0.06, y + h * 0.55, w * 0.4, h * 0.4, CREAM);
  ellipse(x + w * 0.26, y + h * 0.55, w * 0.16, h * 0.22, CREAM);
  fillRect(x + w * 0.24, y + h * 0.28, w * 0.04, h * 0.08, INK);
  circle(x + w * 0.26, y + h * 0.26, h * 0.03, RED);
  for (let i = 0; i < 4; i++) {
    fillRect(x + w * (0.1 + i * 0.09), y + h * 0.6, w * 0.03, h * 0.3, [200, 195, 180]);
  }
  // Chip.
  fillRect(x + w * 0.58, y + h * 0.3, w * 0.34, h * 0.45, [20, 90, 40]);
  fillRect(x + w * 0.62, y + h * 0.36, w * 0.26, h * 0.33, [40, 160, 70]);
  drawText("AI", x + w * 0.66, y + h * 0.42, 1.9, WHITE);
  for (let i = 0; i < 4; i++) {
    fillRect(x + w * (0.6 + i * 0.085), y + h * 0.22, w * 0.045, h * 0.08, GOLD);
    fillRect(x + w * (0.6 + i * 0.085), y + h * 0.75, w * 0.045, h * 0.08, GOLD);
  }
  fillRect(x, y + h * 0.95, w, h * 0.05, [120, 116, 108]);
}

// 5. El Nino — globe with hot band + thermometer.
function illoElNino(x, y, w, h) {
  fillRect(x, y, w, h, NAVY);
  circle(x + w * 0.38, y + h * 0.52, h * 0.36, [50, 120, 200]);
  ellipse(x + w * 0.38, y + h * 0.52, h * 0.36, h * 0.1, [240, 90, 40]);
  ellipse(x + w * 0.38, y + h * 0.52, h * 0.3, h * 0.06, [245, 170, 60]);
  circle(x + w * 0.28, y + h * 0.38, h * 0.05, [120, 200, 240]);
  circle(x + w * 0.48, y + h * 0.66, h * 0.04, [120, 200, 240]);
  // Thermometer.
  fillRect(x + w * 0.74, y + h * 0.18, w * 0.08, h * 0.55, WHITE);
  fillRect(x + w * 0.765, y + h * 0.3, w * 0.03, h * 0.43, RED);
  circle(x + w * 0.78, y + h * 0.78, h * 0.09, RED);
  circle(x + w * 0.78, y + h * 0.78, h * 0.05, [200, 40, 30]);
  for (let i = 0; i < 3; i++) {
    seg(x + w * 0.82, y + h * (0.3 + i * 0.14), x + w * 0.87, y + h * (0.3 + i * 0.14), 1.5, INK);
  }
  // Heat waves.
  for (let i = 0; i < 3; i++) {
    polyline(
      [
        [x + w * (0.12 + i * 0.06), y + h * 0.82],
        [x + w * (0.16 + i * 0.06), y + h * 0.74],
        [x + w * (0.12 + i * 0.06), y + h * 0.66],
        [x + w * (0.16 + i * 0.06), y + h * 0.58],
      ],
      1.5,
      ORANGE,
    );
  }
}

// 6. Nepal — Himalayas + prayer flags.
function illoNepal(x, y, w, h) {
  fillRect(x, y, w, h, SKY);
  circle(x + w * 0.82, y + h * 0.16, h * 0.08, [245, 214, 130]);
  mountain(x - w * 0.05, y + h * 0.3, w * 0.45, h * 0.7, [90, 110, 140], true);
  mountain(x + w * 0.32, y + h * 0.12, w * 0.55, h * 0.88, [70, 90, 120], true);
  mountain(x + w * 0.72, y + h * 0.42, w * 0.4, h * 0.58, [110, 130, 155], true);
  // Prayer flags.
  seg(x + w * 0.05, y + h * 0.18, x + w * 0.95, y + h * 0.3, 1.5, INK);
  const flagCols = [BLUE, WHITE, RED, GREEN, GOLD];
  for (let i = 0; i < 9; i++) {
    const fx = x + w * (0.08 + i * 0.095);
    const fy = y + h * (0.19 + i * 0.013);
    tri(fx, fy, fx + w * 0.05, fy + h * 0.005, fx + w * 0.025, fy + h * 0.09, flagCols[i % 5]);
  }
  fillRect(x, y + h * 0.92, w, h * 0.08, [90, 120, 80]);
}

// 7. India — parliament + seat dots.
function illoIndia(x, y, w, h) {
  fillRect(x, y, w, h, [238, 226, 200]);
  // Parliament building.
  fillRect(x + w * 0.12, y + h * 0.55, w * 0.76, h * 0.38, [200, 170, 120]);
  ellipse(x + w * 0.5, y + h * 0.55, w * 0.2, h * 0.2, [170, 135, 90]);
  fillRect(x + w * 0.48, y + h * 0.3, w * 0.04, h * 0.08, INK);
  for (let i = 0; i < 7; i++) {
    fillRect(x + w * (0.16 + i * 0.1), y + h * 0.62, w * 0.035, h * 0.28, [160, 125, 85]);
  }
  // Seat dots (550 -> 850).
  const dotCols = [ORANGE, RED, BLUE, GREEN, GOLD];
  for (let r = 0; r < 3; r++) {
    for (let col = 0; col < 12; col++) {
      circle(x + w * (0.08 + col * 0.075), y + h * (0.1 + r * 0.09), h * 0.025, dotCols[(r + col) % 5]);
    }
  }
  fillRect(x, y + h * 0.93, w, h * 0.07, [120, 116, 108]);
}

// 8. Famine — wheat stalks + bowl.
function illoFamine(x, y, w, h) {
  fillRect(x, y, w, h, [242, 228, 190]);
  // Wheat stalks.
  for (let i = 0; i < 5; i++) {
    const sx = x + w * (0.16 + i * 0.17);
    seg(sx, y + h * 0.92, sx, y + h * 0.3, 2.5, [150, 115, 50]);
    for (let g = 0; g < 4; g++) {
      const gy = y + h * (0.34 + g * 0.1);
      ellipse(sx - w * 0.03, gy, w * 0.025, h * 0.035, GOLD);
      ellipse(sx + w * 0.03, gy, w * 0.025, h * 0.035, GOLD);
    }
    ellipse(sx, y + h * 0.26, w * 0.02, h * 0.045, GOLD);
  }
  // Bowl.
  ellipse(x + w * 0.5, y + h * 0.88, w * 0.3, h * 0.08, BROWN);
  fillRect(x + w * 0.2, y + h * 0.86, w * 0.6, h * 0.02, BROWN);
}

// 9. Gaza — blue helmets + flag.
function illoGaza(x, y, w, h) {
  fillRect(x, y, w, h, SKY2);
  // Tents row (background).
  for (let i = 0; i < 4; i++) {
    tri(x + w * (0.05 + i * 0.24), y + h * 0.75, x + w * (0.17 + i * 0.24), y + h * 0.5, x + w * (0.29 + i * 0.24), y + h * 0.75, [210, 200, 170]);
  }
  // Flag pole + UN-blue flag, clear of the callout at top-right.
  seg(x + w * 0.3, y + h * 0.12, x + w * 0.3, y + h * 0.75, 2.5, INK);
  fillRect(x + w * 0.3, y + h * 0.12, w * 0.16, h * 0.16, [40, 90, 180]);
  circle(x + w * 0.38, y + h * 0.2, h * 0.045, WHITE);
  // Blue helmets.
  for (let i = 0; i < 3; i++) {
    const hx = x + w * (0.2 + i * 0.2);
    ellipse(hx, y + h * 0.82, w * 0.09, h * 0.07, [40, 90, 180]);
    fillRect(hx - w * 0.09, y + h * 0.82, w * 0.18, h * 0.05, [30, 70, 150]);
    circle(hx, y + h * 0.72, h * 0.035, [200, 170, 140]);
  }
  fillRect(x, y + h * 0.9, w, h * 0.1, [150, 140, 110]);
}

// 10. Europa Clipper — space, Earth arc, probe.
function illoEuropa(x, y, w, h) {
  fillRect(x, y, w, h, NAVY);
  // Stars.
  const stars = [
    [0.08, 0.12], [0.2, 0.3], [0.32, 0.1], [0.55, 0.14], [0.7, 0.08], [0.88, 0.2],
    [0.12, 0.55], [0.6, 0.4], [0.9, 0.55], [0.45, 0.62], [0.75, 0.75], [0.25, 0.8],
  ];
  for (const s of stars) circle(x + w * s[0], y + h * s[1], 1.6, WHITE);
  // Earth arc bottom-left, kept inside the box.
  circle(x + w * 0.25, y + h * 1.02, h * 0.42, [50, 120, 200]);
  circle(x + w * 0.14, y + h * 0.82, h * 0.1, [80, 170, 90]);
  circle(x + w * 0.38, y + h * 0.9, h * 0.09, [80, 170, 90]);
  // Dashed trajectory.
  for (let i = 0; i < 10; i++) {
    const t = i / 10;
    circle(x + w * (0.28 + t * 0.42), y + h * (0.72 - t * 0.32), 2, GOLD);
  }
  // Spacecraft: body + solar panels, left of the callout.
  fillRect(x + w * 0.42, y + h * 0.36, w * 0.16, h * 0.1, [220, 220, 225]);
  fillRect(x + w * 0.3, y + h * 0.38, w * 0.12, h * 0.06, [40, 80, 160]);
  fillRect(x + w * 0.58, y + h * 0.38, w * 0.12, h * 0.06, [40, 80, 160]);
  circle(x + w * 0.5, y + h * 0.41, h * 0.03, GOLD);
  tri(x + w * 0.58, y + h * 0.36, x + w * 0.68, y + h * 0.41, x + w * 0.58, y + h * 0.46, [180, 180, 190]);
}

// 11. Kim train — night, moon, mountains, green train.
function illoKim(x, y, w, h) {
  fillRect(x, y, w, h, [24, 38, 66]);
  circle(x + w * 0.5, y + h * 0.12, h * 0.08, [240, 235, 210]);
  circle(x + w * 0.47, y + h * 0.1, h * 0.065, [24, 38, 66]);
  mountain(x - w * 0.05, y + h * 0.4, w * 0.5, h * 0.6, [16, 26, 48], true);
  mountain(x + w * 0.4, y + h * 0.5, w * 0.5, h * 0.5, [20, 32, 56], false);
  // Train.
  fillRect(x + w * 0.08, y + h * 0.62, w * 0.84, h * 0.2, [30, 110, 60]);
  fillRect(x + w * 0.08, y + h * 0.62, w * 0.84, h * 0.05, [45, 140, 75]);
  for (let i = 0; i < 6; i++) {
    fillRect(x + w * (0.13 + i * 0.13), y + h * 0.68, w * 0.07, h * 0.08, [255, 220, 120]);
  }
  fillRect(x + w * 0.86, y + h * 0.66, w * 0.06, h * 0.1, [200, 200, 210]);
  // Tracks.
  seg(x, y + h * 0.88, x + w, y + h * 0.88, 2.5, [140, 140, 150]);
  seg(x, y + h * 0.95, x + w, y + h * 0.95, 2.5, [140, 140, 150]);
  for (let i = 0; i < 8; i++) {
    seg(x + w * (0.04 + i * 0.12), y + h * 0.88, x + w * (0.04 + i * 0.12), y + h * 0.95, 2, [140, 140, 150]);
  }
}

// 12. Syria — warship, sea, blast.
function illoSyria(x, y, w, h) {
  fillRect(x, y, w, h * 0.5, SKY2);
  fillRect(x, y + h * 0.5, w, h * 0.5, SEA);
  waves(x + w * 0.05, y + h * 0.6, w * 0.9, WHITE);
  waves(x + w * 0.1, y + h * 0.85, w * 0.8, [200, 225, 240]);
  // Warship.
  fillRect(x + w * 0.1, y + h * 0.48, w * 0.6, h * 0.14, [110, 118, 128]);
  tri(x + w * 0.7, y + h * 0.48, x + w * 0.82, y + h * 0.56, x + w * 0.7, y + h * 0.62, [110, 118, 128]);
  fillRect(x + w * 0.22, y + h * 0.34, w * 0.3, h * 0.14, [140, 148, 158]);
  seg(x + w * 0.3, y + h * 0.2, x + w * 0.3, y + h * 0.34, 3, [90, 98, 108]);
  seg(x + w * 0.44, y + h * 0.24, x + w * 0.44, y + h * 0.34, 3, [90, 98, 108]);
  // Flag.
  fillRect(x + w * 0.3, y + h * 0.2, w * 0.09, h * 0.05, GREEN);
  // Blast at the stern + smoke.
  flame(x + w * 0.72, y + h * 0.48, h * 0.08);
  smokePuff(x + w * 0.76, y + h * 0.3, h * 0.08);
  circle(x + w * 0.85, y + h * 0.14, h * 0.06, [245, 214, 130]);
}

// 13. Korea — courthouse + Taegeuk flag.
function illoKorea(x, y, w, h) {
  fillRect(x, y, w, h, SKY2);
  // Courthouse.
  fillRect(x + w * 0.08, y + h * 0.5, w * 0.42, h * 0.42, CREAM);
  tri(x + w * 0.06, y + h * 0.5, x + w * 0.29, y + h * 0.3, x + w * 0.52, y + h * 0.5, [200, 190, 170]);
  for (let i = 0; i < 4; i++) {
    fillRect(x + w * (0.12 + i * 0.09), y + h * 0.56, w * 0.03, h * 0.32, [180, 170, 150]);
  }
  // Taegeuk flag.
  fillRect(x + w * 0.58, y + h * 0.28, w * 0.36, h * 0.42, WHITE);
  ring(x + w * 0.76, y + h * 0.49, h * 0.1, 2, INK);
  circle(x + w * 0.76, y + h * 0.44, h * 0.05, RED);
  circle(x + w * 0.76, y + h * 0.54, h * 0.05, BLUE);
  for (const [bx, by] of [
    [0.61, 0.31], [0.88, 0.31], [0.61, 0.62], [0.88, 0.62],
  ]) {
    fillRect(x + w * bx, y + h * by, w * 0.05, h * 0.02, INK);
  }
  fillRect(x, y + h * 0.92, w, h * 0.08, [120, 116, 108]);
}

const ILLOS = [
  illoKyiv, illoHormuz, illoVenezuela, illoNvidia, illoElNino, illoNepal,
  illoIndia, illoFamine, illoGaza, illoEuropa, illoKim, illoSyria, illoKorea,
];

// ---------------------------------------------------------------- scene data
// All 13 stories happened or were first reported Thursday 3 December 2026.
// 1–2, 4–9 from the original brief; 3, 10–13 verified from reporting outlets.
// Copy is mixed case, using only glyphs in the font table (no accents).

const SCENES = [
  {
    n: 1, tag: "UKRAINE · WAR", tagColor: BLUE,
    headline: "Russia pounds Kyiv for a third day running",
    body: "A morning strike hits a mall in north Kyiv: four killed, 20 to hospital. Germany summons Russia's envoy.",
    source: "BBC · GUARDIAN", status: "CONFIRMED",
    callout: ["4+", "KILLED"], calloutColor: RED, pin: [28, 52], big: true,
  },
  {
    n: 2, tag: "MIDDLE EAST · SHIPPING", tagColor: BROWN,
    headline: "Iran's Guards say tanker hit mine",
    body: "Tehran's drones and missiles have hit at least 15 ships since mid-November.",
    source: "AL JAZEERA", status: "CLAIM",
    callout: ["15", "SHIPS"], calloutColor: RED, pin: [58, 29], big: true,
  },
  {
    n: 3, tag: "AMERICAS · VENEZUELA", tagColor: GREEN,
    headline: "Gonzalez returns to Venezuela from exile",
    body: "Widely seen as the 2024 winner, two years away. Greeted by Machado in Caracas.",
    source: "AP · REUTERS", status: "CONFIRMED",
    callout: ["HOME", ""], calloutColor: GREEN, pin: [-66.9, 10.5], big: true,
  },
  {
    n: 4, tag: "US · TECH", tagColor: PURPLE,
    headline: "Huang grilled on China chips",
    body: "Nvidia chief admits his chips were smuggled into China for the first time.",
    source: "REUTERS · SENATE", status: "CONFIRMED",
    callout: ["3", "HOURS"], calloutColor: PURPLE, pin: [-77, 39], big: false,
  },
  {
    n: 5, tag: "WORLD · CLIMATE", tagColor: TEAL,
    headline: "UN: strongest El Nino since 1950",
    body: "WMO sees it peaking in Dec-Jan and lasting into March at least.",
    source: "WMO · BBC · REUTERS", status: "OFFICIAL",
    callout: ["RECORD", ""], calloutColor: TEAL, pin: [-150, 0], big: false,
  },
  {
    n: 6, tag: "NEPAL · DISASTER", tagColor: RUST,
    headline: "Nepal declares 3,915 flood dead",
    body: "3,915 Nepalis lost in the August floods are now counted among the dead.",
    source: "REUTERS · CNN", status: "CONFIRMED",
    callout: ["3,915", "DEAD"], calloutColor: RUST, pin: [90, 34], big: false,
  },
  {
    n: 7, tag: "ASIA · PARLIAMENT", tagColor: BROWN,
    headline: "India votes for a bigger Parliament",
    body: "Upper house passes it, 177-65; the states must still ratify.",
    source: "PTI · THE HINDU", status: "CONFIRMED",
    callout: ["177-65", "PASSED"], calloutColor: BROWN, pin: [76, 24], big: false,
  },
  {
    n: 8, tag: "AFRICA · HUNGER", tagColor: GREEN,
    headline: "UN famine warning for three nations",
    body: "Guterres seeks $2.8bn to stop hunger in the Horn of Africa and Sudan.",
    source: "UN · AL JAZEERA", status: "OFFICIAL",
    callout: ["$2.8BN", "APPEAL"], calloutColor: GREEN, pin: [30, 13], big: false,
  },
  {
    n: 9, tag: "GAZA · HUMANITARIAN", tagColor: BLUE,
    headline: "Force due in Gaza in 60 days",
    body: "Its commander says troops will enter Gaza in two months.",
    source: "AL JAZEERA", status: "OFFICIAL",
    callout: ["60", "DAYS"], calloutColor: BLUE, pin: [36, 33], big: false,
  },
  {
    n: 10, tag: "SPACE · SCIENCE", tagColor: NAVY,
    headline: "Europa Clipper swings past Earth",
    body: "Closest pass 20:14 UTC, 3,200 km over the Atlantic, on its way to Jupiter.",
    source: "NASA · AP", status: "OFFICIAL",
    callout: ["3,200", "KM"], calloutColor: NAVY, pin: [-30, 15], big: false,
  },
  {
    n: 11, tag: "N. KOREA · DIPLOMACY", tagColor: GREEN,
    headline: "Kim Jong Un ends China state visit",
    body: "Two days of talks with Xi; leaves Tianjin by special train.",
    source: "KCNA · XINHUA", status: "CONFIRMED",
    callout: ["BY TRAIN", ""], calloutColor: GREEN, pin: [115, 41], big: false,
  },
  {
    n: 12, tag: "MIDDLE EAST · CONFLICT", tagColor: RED,
    headline: "Navy chief killed in Saudi Arabia",
    body: "States say exercise accident; Syrian officials blame Houthis.",
    source: "REUTERS · AP", status: "OFFICIAL",
    callout: ["4", "DEAD"], calloutColor: RED, pin: [46, 16], big: false,
  },
  {
    n: 13, tag: "S. KOREA · JUSTICE", tagColor: PURPLE,
    headline: "Ex-first lady's 5-year term stands",
    body: "Kim Keon Hee's gifts case closes; nine years in total.",
    source: "SBS NEWS", status: "CONFIRMED",
    callout: ["5", "YEARS"], calloutColor: PURPLE, pin: [131, 34], big: false,
  },
];

// Numbered badge: filled circle, white number, overlapping the illustration.
function drawBadge(n, cx, cy, r, scale) {
  circle(cx, cy, r, RED);
  ring(cx, cy, r, 1.5, WHITE);
  const t = String(n);
  drawText(t, cx - textWidth(t, scale) / 2, cy - 5 * scale, scale, WHITE);
}

// Callout box: big value over a small label, on a flat colour.
function drawCallout(callout, color, x, y, w, h) {
  fillRect(x, y, w, h, color);
  const [value, label] = callout;
  if (label === "") {
    const s = value.length > 6 ? 1.3 : 1.8;
    drawText(value, x + (w - textWidth(value, s)) / 2, y + (h - 10 * s) / 2, s, WHITE);
  } else {
    const vs = value.length > 5 ? 1.5 : 2.0;
    const ls = 0.95;
    const total = 10 * vs + 2 + 10 * ls;
    let ty = y + (h - total) / 2;
    drawText(value, x + (w - textWidth(value, vs)) / 2, ty, vs, WHITE);
    ty += 10 * vs + 2;
    drawText(label, x + (w - textWidth(label, ls)) / 2, ty, ls, WHITE);
  }
}

// One numbered scene. big = row A (large), small = rows B/C.
function drawScene(s, x, y, w, h) {
  const big = s.big;
  const illoH = big ? 132 : 74;
  const tagS = big ? 1.2 : 1.0;
  const headS = big ? 1.8 : 1.4;
  const bodyS = big ? 1.2 : 0.95;
  const srcS = big ? 0.95 : 0.85;
  const tagY = y + illoH + 6;
  const headY = tagY + 11 * tagS + 4;
  const headLines = wrap(s.headline, w, headS, 2);
  const bodyY = headY + headLines.length * LINE_H * headS + 4;
  const bodyLines = wrap(s.body, w, bodyS, 3);
  const srcY = bodyY + bodyLines.length * LINE_H * bodyS + 5;
  assert(srcY + 11 * srcS <= y + h, `scene ${s.n} overflows its box`);

  ILLOS[s.n - 1](x, y, w, illoH);
  // Badge top-left, callout inside the illustration.
  drawBadge(s.n, x + (big ? 16 : 12), y + (big ? 16 : 12), big ? 13 : 10, big ? 1.15 : 0.9);
  if (big) {
    drawCallout(s.callout, s.calloutColor, x + 8, y + illoH - 52, 104, 44);
  } else {
    drawCallout(s.callout, s.calloutColor, x + w - 82, y + 6, 76, 34);
  }
  // Tag, headline, body, source + status.
  drawText(s.tag, x, tagY, tagS, s.tagColor);
  let hy = headY;
  for (const ln of headLines) {
    drawText(ln, x, hy, headS, INK);
    hy += LINE_H * headS;
  }
  let by = bodyY;
  for (const ln of bodyLines) {
    drawText(ln, x, by, bodyS, INK);
    by += LINE_H * bodyS;
  }
  drawText(s.source, x, srcY, srcS, GRAY);
  drawStatusTag(s.status, x + w, srcY, 0.8);
}

// ---------------------------------------------------------------- masthead

fillRect(0, 0, W, 78, NAVY);
drawText("THE WORLD ON ONE DAY", 12, 2, 1.1, GOLD);
drawTextRight("29 DATED STORIES · 13 DRAWN SCENES · 16 IN BRIEF · SOURCED", W - 12, 2, 1.0, [200, 210, 225]);
drawText("Thursday 3 December 2026", Math.floor((W - textWidth("Thursday 3 December 2026", 4.0)) / 2), 20, 4.0, WHITE);
fillRect(0, 78, W, 2, GOLD);

// Ticker.
drawText("DRONE HITS A KYIV MALL · NOVEMBER FIRST MONTH PAST 2°C · INDIA BACKS 850-SEAT PARLIAMENT · NEPAL DECLARES 3,915 DEAD", 12, 88, 1.0, RED);
fillRect(0, 99, W, 1, INK);

// ---------------------------------------------------------------- numbers strip

const NUMBERS = [
  ["4+", "killed in a Kyiv mall strike"],
  ["$2.8BN", "UN famine appeal for the Horn of Africa"],
  ["3,915", "Nepal flood missing declared dead"],
  ["60 DAYS", "until troops enter Gaza"],
  ["15", "ships hit near Hormuz since mid-Nov"],
  ["1950", "El Nino strongest since records began"],
];

drawText("THURSDAY IN NUMBERS", 12, 104, 1.3, RED);
fillRect(12, 119, 1000, 1, RED);
{
  const cellW = 1000 / 6;
  for (let i = 0; i < 6; i++) {
    const cx = 12 + i * cellW;
    const [num, cap] = NUMBERS[i];
    drawText(num, cx + 4, 123, 1.7, RED);
    const lines = wrap(cap, cellW - 8, 0.95, 2);
    let ly = 142;
    for (const ln of lines) {
      drawText(ln, cx + 4, ly, 0.95, INK);
      ly += LINE_H * 0.95;
    }
    if (i > 0) fillRect(cx, 123, 1, 42, [200, 192, 172]);
  }
}
fillRect(0, 168, W, 1, INK);

// ---------------------------------------------------------------- scenes

// Row A: 3 large scenes (1, 2, 3), y 174..443.
drawScene(SCENES[0], 12, 174, 404, 269);
drawScene(SCENES[1], 428, 174, 288, 269);
drawScene(SCENES[2], 728, 174, 284, 269);
fillRect(0, 446, W, 1, INK);

// Row B: scenes 4–8, y 450..637.
{
  const bw = 196;
  const gap = (1000 - 5 * bw) / 4;
  for (let i = 0; i < 5; i++) {
    drawScene(SCENES[3 + i], 12 + i * (bw + gap), 450, bw, 187);
  }
}
fillRect(0, 640, W, 1, INK);

// Row C: scenes 9–13, y 644..831.
{
  const bw = 196;
  const gap = (1000 - 5 * bw) / 4;
  for (let i = 0; i < 5; i++) {
    drawScene(SCENES[8 + i], 12 + i * (bw + gap), 644, bw, 187);
  }
}

// ---------------------------------------------------------------- map

const MAP_X = 12;
const MAP_Y = 836;
const MAP_W = 296;
const MAP_H = 116;
const MAP_TITLE_H = 16;

function project(lon, lat) {
  const mx = MAP_X + ((lon + 180) / 360) * MAP_W;
  const my = MAP_Y + MAP_TITLE_H + ((72 - lat) / 127) * (MAP_H - MAP_TITLE_H);
  return [mx, my];
}

fillRect(MAP_X, MAP_Y, MAP_W, MAP_TITLE_H, NAVY);
drawText("ON THE MAP · NUMBERS MATCH", MAP_X + 6, MAP_Y + 3, 0.95, WHITE);
fillRect(MAP_X, MAP_Y + MAP_TITLE_H, MAP_W, MAP_H - MAP_TITLE_H, SKY2);

// Continents as flat shapes (lon/lat polygons).
const CONTINENTS = [
  // North America.
  [
    [-168, 66], [-140, 70], [-120, 72], [-95, 72], [-80, 73], [-60, 60], [-55, 47],
    [-70, 42], [-75, 35], [-81, 26], [-97, 26], [-105, 20], [-95, 16], [-86, 12],
    [-80, 9], [-95, 18], [-110, 23], [-125, 40], [-125, 48], [-140, 60], [-155, 58],
    [-168, 66],
  ],
  // South America.
  [
    [-79, 9], [-75, 10], [-62, 11], [-52, 5], [-50, 0], [-41, -3], [-35, -8],
    [-40, -20], [-48, -28], [-58, -35], [-65, -41], [-70, -54], [-74, -40],
    [-72, -20], [-77, -12], [-81, -4], [-80, 1], [-79, 9],
  ],
  // Europe.
  [
    [-10, 36], [-9, 43], [-2, 48], [0, 51], [5, 53], [8, 57], [10, 59],
    [18, 56], [21, 55], [24, 58], [28, 71], [31, 70], [40, 68], [50, 69],
    [44, 66], [40, 60], [33, 56], [30, 46], [28, 44], [23, 40], [19, 42],
    [12, 44], [3, 42], [-2, 37], [-9, 37], [-10, 36],
  ],
  // Africa.
  [
    [-6, 35], [10, 37], [11, 34], [20, 32], [32, 31], [35, 28], [43, 12],
    [51, 11], [48, 1], [41, -2], [40, -10], [35, -18], [33, -26], [26, -34],
    [19, -35], [16, -28], [12, -18], [9, -1], [9, 4], [-8, 5], [-17, 15],
    [-17, 21], [-16, 28], [-10, 31], [-6, 35],
  ],
  // Asia.
  [
    [40, 68], [50, 69], [60, 70], [70, 73], [80, 73], [100, 77], [120, 73],
    [140, 72], [160, 70], [178, 65], [170, 60], [162, 56], [156, 51], [142, 50],
    [135, 43], [127, 40], [122, 32], [120, 25], [109, 18], [105, 9], [100, 6],
    [97, 16], [92, 21], [88, 22], [80, 13], [76, 8], [73, 20], [66, 25],
    [61, 25], [57, 26], [52, 28], [48, 30], [44, 29], [40, 36], [36, 36],
    [30, 36], [27, 40], [23, 40], [26, 44], [28, 45], [30, 46], [35, 50],
    [40, 60], [40, 68],
  ],
  // Australia.
  [
    [114, -22], [122, -14], [132, -11], [142, -11], [146, -19], [153, -27],
    [150, -37], [140, -38], [130, -32], [124, -33], [115, -35], [114, -22],
  ],
];

for (const poly of CONTINENTS) {
  fillPoly(poly.map(([lo, la]) => project(lo, la)), [228, 214, 178]);
}

// Pins 1–13.
for (const s of SCENES) {
  const [pxx, pyy] = project(s.pin[0], s.pin[1]);
  circle(pxx, pyy, 5, RED);
  ring(pxx, pyy, 5, 1.5, WHITE);
  const t = String(s.n);
  drawText(t, pxx - textWidth(t, 0.6) / 2, pyy - 3, 0.6, WHITE);
}
drawText("PINS MATCH DRAWN STORIES; 5 IS GLOBAL.", MAP_X, MAP_Y + MAP_H + 4, 0.85, GRAY);

// ---------------------------------------------------------------- also list

const ALSO_X = 320;
const ALSO_Y = 836;
const ALSO_W = 692;
const ALSO_H = 116;

const ALSO = [
  [14, "US", "Jobless claims hit 181,000", "REUTERS", "OFFICIAL"],
  [15, "BRAZIL", "Congress enacts security law", "UPI", "OFFICIAL"],
  [16, "GAZA", "Storm floods camps; boy, 5, dies", "BBC", "CONFIRMED"],
  [17, "AUSTRALIA", "M5.3 quake off Mackay", "GEOSCIENCE", "OFFICIAL"],
  [18, "MARKETS", "Bitcoin sinks 14% on warning", "CNN", "REPORTED"],
  [19, "ETHIOPIA", "Lawmakers clear Abiy's path", "BBC", "REPORTED"],
  [20, "LEBANON", "Hezbollah backers clash", "REUTERS", "CONFIRMED"],
  [21, "US", "Trump grants 63 pardons", "AP", "OFFICIAL"],
  [22, "MEXICO", "Mayors held in cartel sweep", "REUTERS", "REPORTED"],
  [23, "CANADA", "Carney drops climate target", "UPI", "OFFICIAL"],
  [24, "CLIMATE", "First month past 2°C", "COPERNICUS", "OFFICIAL"],
  [25, "TECH", "Giants back quantum switch", "FAST CO.", "REPORTED"],
  [26, "YEMEN", "Houthis claim Saudi strike", "AP", "CLAIM"],
  [27, "HORMUZ", "US stops a dozen drones a day", "NYT", "REPORTED"],
  [28, "SYRIA", "Seven more hurt in incident", "REUTERS", "REPORTED"],
  [29, "VENEZUELA", "Machado seeks vote", "AL JAZEERA", "REPORTED"],
];

fillRect(ALSO_X, ALSO_Y, ALSO_W, 16, NAVY);
drawText("ALSO ON THURSDAY 3 DECEMBER", ALSO_X + 6, ALSO_Y + 3, 1.0, WHITE);
drawTextRight("16 MORE STORIES · ALL SOURCED", ALSO_X + ALSO_W - 6, ALSO_Y + 3, 0.9, GOLD);

{
  const colW = 342;
  const rowH = 12.5;
  const top = ALSO_Y + 22;
  for (let i = 0; i < ALSO.length; i++) {
    const [n, place, head, outlet, status] = ALSO[i];
    const col = i < 8 ? 0 : 1;
    const row = i % 8;
    const rx = ALSO_X + col * (colW + 8);
    const ry = top + row * rowH;
    const numS = 0.95;
    const bodyS = 0.95;
    const right = ALSO_X + (col + 1) * colW + col * 8;
    drawStatusTag(status, right, ry - 1, 0.65);
    drawText(`${n} ${place} `, rx, ry, numS, RED);
    let bx = rx + textWidth(`${n} ${place} `, numS);
    const avail = right - textWidth(status, 0.65) - 10 - bx;
    drawText(head, bx, ry, bodyS, INK);
    const headW = textWidth(head, bodyS);
    drawText(outlet, bx + headW + 4, ry, bodyS, GRAY);
    assert(bx + headW + 4 + textWidth(outlet, bodyS) <= right - textWidth(status, 0.65) - 10, `also row ${n} overflows`);
    assert(avail > 0, `also row ${n} has no room`);
  }
}

// ---------------------------------------------------------------- footer

fillRect(12, 966, 1000, 26, CREAM);
for (const [bx, by, bw, bh] of [
  [12, 966, 1000, 2], [12, 990, 1000, 2], [12, 966, 2, 26], [1010, 966, 2, 26],
]) {
  fillRect(bx, by, bw, bh, RED);
}
drawText(
  "ONE DAY ONLY: EVERY STORY HERE HAPPENED OR WAS FIRST REPORTED THURSDAY 3 DECEMBER 2026 (ANY TIME ZONE).",
  22, 974, 1.0, RED,
);
drawText(
  "LEFT OUT, NOT 3 DEC: SENATE EPSTEIN-FILES VOTE (2 DEC) · 224 DEAD IN BOAT CAPSIZE OFF MAURITANIA (1 DEC) · SUPREME COURT AR-15 HEARING (2 DEC)",
  12, 998, 0.95, INK,
);
drawText(
  "DRAWINGS, NOT PHOTOS · CONFIRMED: TWO OR MORE OUTLETS · OFFICIAL: AN AUTHORITY'S STATEMENT · REPORTED: ONE OUTLET · CLAIM: ONE SIDE'S ACCOUNT",
  12, 1012, 0.85, GRAY,
);

// ---------------------------------------------------------------- write

writeFileSync("entry.png", encodePNG(W, H, px));
console.log("wrote entry.png");
