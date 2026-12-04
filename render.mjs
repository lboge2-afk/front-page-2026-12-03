// render.mjs — draws the newspaper front page for Thursday 3 December 2026
// and writes entry.png (1024x1024, RGB, no dependencies, no network).
//
// Node built-ins only. Fully deterministic: no randomness, no clock, no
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
const PAPER = [245, 241, 232]; // #F5F1E8
const INK = [20, 17, 14]; // #14110E
const RED = [140, 28, 19]; // #8C1C13
const GRAY = [90, 84, 76]; // #5A544C

const px = new Uint8Array(W * H * 3);

function fillRect(x, y, w, h, c) {
  const x0 = Math.max(0, x);
  const y0 = Math.max(0, y);
  const x1 = Math.min(W, x + w);
  const y1 = Math.min(H, y + h);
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

function hrule(x, y, w, color) {
  fillRect(x, y, w, 2, color);
}

fillRect(0, 0, W, H, PAPER);

// ---------------------------------------------------------------- 5x7 bitmap font
// Every glyph is 7 rows of 5 cells; "#" is ink, "." is empty. All copy is
// uppercase, as befits a newspaper front page.

const FONT = {
  A: [".###.", "#...#", "#...#", "#####", "#...#", "#...#", "#...#"],
  B: ["####.", "#...#", "#...#", "####.", "#...#", "#...#", "####."],
  C: [".####", "#....", "#....", "#....", "#....", "#....", ".####"],
  D: ["####.", "#...#", "#...#", "#...#", "#...#", "#...#", "####."],
  E: ["#####", "#....", "#....", "####.", "#....", "#....", "#####"],
  F: ["#####", "#....", "#....", "####.", "#....", "#....", "#...."],
  G: [".####", "#....", "#....", "#.###", "#...#", "#...#", ".###."],
  H: ["#...#", "#...#", "#...#", "#####", "#...#", "#...#", "#...#"],
  I: ["#####", "..#..", "..#..", "..#..", "..#..", "..#..", "#####"],
  J: ["..###", "...#.", "...#.", "...#.", "...#.", "#..#.", ".##.."],
  K: ["#...#", "#..#.", "#.#..", "##...", "#.#..", "#..#.", "#...#"],
  L: ["#....", "#....", "#....", "#....", "#....", "#....", "#####"],
  M: ["#...#", "##.##", "#.#.#", "#.#.#", "#...#", "#...#", "#...#"],
  N: ["#...#", "##..#", "##..#", "#.#.#", "#..##", "#..##", "#...#"],
  O: [".###.", "#...#", "#...#", "#...#", "#...#", "#...#", ".###."],
  P: ["####.", "#...#", "#...#", "####.", "#....", "#....", "#...."],
  Q: [".###.", "#...#", "#...#", "#...#", "#.#.#", "#..#.", ".##.#"],
  R: ["####.", "#...#", "#...#", "####.", "#.#..", "#..#.", "#...#"],
  S: [".####", "#....", "#....", ".###.", "....#", "....#", "####."],
  T: ["#####", "..#..", "..#..", "..#..", "..#..", "..#..", "..#.."],
  U: ["#...#", "#...#", "#...#", "#...#", "#...#", "#...#", ".###."],
  V: ["#...#", "#...#", "#...#", "#...#", "#...#", ".#.#.", "..#.."],
  W: ["#...#", "#...#", "#...#", "#.#.#", "#.#.#", "##.##", "#...#"],
  X: ["#...#", "#...#", ".#.#.", "..#..", ".#.#.", "#...#", "#...#"],
  Y: ["#...#", "#...#", ".#.#.", "..#..", "..#..", "..#..", "..#.."],
  Z: ["#####", "....#", "...#.", "..#..", ".#...", "#....", "#####"],
  "0": [".###.", "#...#", "#..##", "#.#.#", "##..#", "#...#", ".###."],
  "1": ["..#..", ".##..", "..#..", "..#..", "..#..", "..#..", ".###."],
  "2": [".###.", "#...#", "....#", "...#.", "..#..", ".#...", "#####"],
  "3": ["####.", "....#", "....#", ".###.", "....#", "....#", "####."],
  "4": ["...#.", "..##.", ".#.#.", "#..#.", "#####", "...#.", "...#."],
  "5": ["#####", "#....", "####.", "....#", "....#", "#...#", ".###."],
  "6": [".###.", "#....", "#....", "####.", "#...#", "#...#", ".###."],
  "7": ["#####", "....#", "...#.", "...#.", "..#..", "..#..", "..#.."],
  "8": [".###.", "#...#", "#...#", ".###.", "#...#", "#...#", ".###."],
  "9": [".###.", "#...#", "#...#", ".####", "....#", "....#", ".###."],
  " ": [".....", ".....", ".....", ".....", ".....", ".....", "....."],
  ".": [".....", ".....", ".....", ".....", ".....", ".##..", ".##.."],
  ",": [".....", ".....", ".....", ".....", ".##..", ".##..", ".#..."],
  ":": [".....", ".##..", ".##..", ".....", ".##..", ".##..", "....."],
  ";": [".....", ".##..", ".##..", ".....", ".##..", ".##..", ".#..."],
  "'": ["..#..", "..#..", ".#...", ".....", ".....", ".....", "....."],
  '"': [".#.#.", ".#.#.", ".....", ".....", ".....", ".....", "....."],
  "-": [".....", ".....", ".....", ".###.", ".....", ".....", "....."],
  "!": ["..#..", "..#..", "..#..", "..#..", "..#..", ".....", "..#.."],
  "?": [".###.", "#...#", "....#", "...#.", "..#..", ".....", "..#.."],
  "(": ["...#.", "..#..", ".#...", ".#...", ".#...", "..#..", "...#."],
  ")": [".#...", "..#..", "...#.", "...#.", "...#.", "..#..", ".#..."],
  "&": [".##..", "#..#.", "#.#..", ".#...", "#.#.#", "#..#.", ".##.#"],
  "/": ["....#", "....#", "...#.", "...#.", "..#..", "..#..", ".#..."],
  "%": ["##..#", "##.#.", "...#.", "..#..", ".#...", "#.##.", "#..##"],
  "+": [".....", "..#..", "..#..", "#####", "..#..", "..#..", "....."],
  $: ["..#..", ".####", "#.#..", ".###.", "..#.#", "####.", "..#.."],
  "·": [".....", ".....", ".....", ".##..", ".##..", ".....", "....."],
  "—": [".....", ".....", ".....", "#####", ".....", ".....", "....."],
};

function assert(cond, msg) {
  if (!cond) throw new Error("layout assert failed: " + msg);
}

// Validate the font table itself: every glyph is 7 rows of 5 cells.
for (const [ch, rows] of Object.entries(FONT)) {
  assert(rows.length === 7, `glyph ${ch} has ${rows.length} rows`);
  for (const r of rows) assert(r.length === 5, `glyph ${ch} row "${r}" is not 5 wide`);
}

const ADV = 6; // advance per character, in font units
const LINE_H = 9; // line height, in font units

function textWidth(text, scale) {
  return text.length === 0 ? 0 : text.length * ADV * scale - scale;
}

function drawGlyph(ch, x, y, scale, color) {
  const g = FONT[ch];
  assert(g !== undefined, `missing glyph for ${JSON.stringify(ch)}`);
  for (let r = 0; r < 7; r++) {
    const row = g[r];
    for (let c = 0; c < 5; c++) {
      if (row[c] === "#") fillRect(x + c * scale, y + r * scale, scale, scale, color);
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

// Greedy word wrap measured with the same advance as the renderer.
// Throws if a word alone is too wide or the text needs more than maxLines.
function wrap(text, maxWidth, scale, maxLines) {
  const words = text.split(" ");
  const lines = [];
  let cur = "";
  for (const w of words) {
    const trial = cur ? cur + " " + w : w;
    if (textWidth(trial, scale) <= maxWidth) {
      cur = trial;
    } else {
      if (cur === "") throw new Error(`word too wide for box: ${w}`);
      lines.push(cur);
      cur = w;
      if (textWidth(cur, scale) > maxWidth) throw new Error(`word too wide for box: ${w}`);
    }
  }
  if (cur) lines.push(cur);
  if (lines.length > maxLines) {
    throw new Error(`text needs ${lines.length} lines, max ${maxLines}: ${text}`);
  }
  return lines;
}

// ---------------------------------------------------------------- layout

const MARGIN = 48;
const CW = W - MARGIN * 2; // 928 content width
const RIGHT = W - MARGIN; // 976

// 1. Masthead (scale 7), centered.
drawTextCentered("THE GLOBAL EDITION", MARGIN, 7, INK);
// Double rule.
hrule(MARGIN, 110, CW, INK);
hrule(MARGIN, 115, CW, INK);
// Date line (scale 2), centered.
drawTextCentered("THURSDAY, 3 DECEMBER 2026 · WORLD EDITION", 126, 2, INK);
// Thin rule.
hrule(MARGIN, 150, CW, INK);

// 2. Lead story — Hormuz.
drawText("HORMUZ", MARGIN, 168, 2, RED);
const LEAD_HEAD = [
  "TANKER HIT BY IRANIAN",
  "MINE IN STRAIT OF HORMUZ",
  "AS OIL PRICES CLIMB",
];
LEAD_HEAD.forEach((line, i) => {
  assert(textWidth(line, 5) <= CW, `lead headline line too wide: ${line}`);
  drawText(line, MARGIN, 194 + i * 48, 5, INK);
});
const LEAD_DECK =
  "A TANKER EXPLODED AFTER STRIKING AN IRANIAN SEA MINE, THE REVOLUTIONARY " +
  "GUARD SAID, AS TEHRAN'S DRONES AND MISSILES HAVE HIT AT LEAST 15 " +
  "COMMERCIAL SHIPS SINCE MID-NOVEMBER. OIL ROSE FOR A SECOND DAY.";
const deckLines = wrap(LEAD_DECK, CW, 2, 3);
deckLines.forEach((line, i) => drawText(line, MARGIN, 340 + i * 20, 2, INK));
// Rule under the lead.
hrule(MARGIN, 410, CW, INK);

// 3. Grid: 2 columns x 3 rows.
const COL_W = 452;
const COL_X = [MARGIN, MARGIN + COL_W + 24]; // 48, 524
const ROW_Y = [428, 588, 748];

const BLOCKS = [
  {
    kicker: "KYIV",
    headline: "FOUR KILLED IN KYIV MALL STRIKE",
    body: "A RUSSIAN STRIKE ON A NORTH KYIV MALL KILLED FOUR AND SENT 20 TO HOSPITAL. BERLIN SUMMONED THE ENVOY.",
  },
  {
    kicker: "FAMINE WATCH",
    headline: "UN SEEKS $2.8BN TO STOP FAMINE",
    body: "UN CHIEF SEEKS $2.8 BILLION TO STOP FAMINE IN THE HORN OF AFRICA. IN SUDAN, 19 MILLION FACE ACUTE HUNGER.",
  },
  {
    kicker: "CLIMATE",
    headline: "EL NINO STRONGEST SINCE 1950",
    body: "THE WMO SAYS THIS EL NINO IS THE STRONGEST SINCE RECORDS BEGAN IN 1950. ITS IMPACTS LAST INTO MARCH.",
  },
  {
    kicker: "NEPAL",
    headline: "NEPAL DECLARES 3,915 FLOOD DEAD",
    body: "NEPAL DECLARED 3,915 PEOPLE MISSING IN AUGUST'S FLOODS DEAD, CLEARING THE WAY FOR DEATH CERTIFICATES.",
  },
  {
    kicker: "SILICON",
    headline: "HUANG ADMITS CHIP SMUGGLING",
    body: "NVIDIA CHIEF JENSEN HUANG TOLD A SENATE PANEL HIS CHIPS WERE SMUGGLED INTO CHINA, A FIRST PUBLIC ADMISSION.",
  },
  {
    kicker: "DELHI",
    headline: "INDIA DEBATES DELIMITATION BILL",
    body: "DELIMITATION BILLS REACHED THE RAJYA SABHA AFTER THE LOK SABHA. THE 132ND AMENDMENT DREW PROTESTS.",
  },
];

BLOCKS.forEach((b, i) => {
  const x = COL_X[i % 2];
  const y = ROW_Y[Math.floor(i / 2)];
  // Kicker (scale 2, red).
  drawText(b.kicker, x, y, 2, RED);
  // Headline (scale 3, at most 2 lines).
  const headLines = wrap(b.headline, COL_W, 3, 2);
  headLines.forEach((line, j) => drawText(line, x, y + 24 + j * 27, 3, INK));
  // Body (scale 2, at most 3 lines).
  const bodyLines = wrap(b.body, COL_W, 2, 3);
  bodyLines.forEach((line, j) => drawText(line, x, y + 82 + j * 18, 2, INK));
});

// 4. Footer: rule, market strip, PAGE ONE.
hrule(MARGIN, 898, CW, INK);
const STRIP = "MARKETS · IHSG 5,438.73 +0.08% · OIL UP A SECOND DAY";
assert(textWidth(STRIP, 2) + 24 + textWidth("PAGE ONE", 2) <= CW, "footer strip too wide");
drawText(STRIP, MARGIN, 912, 2, GRAY);
drawText("PAGE ONE", RIGHT - textWidth("PAGE ONE", 2), 912, 2, INK);

// ---------------------------------------------------------------- write PNG

const png = encodePNG(W, H, px);
writeFileSync("entry.png", png);
console.log("wrote entry.png", png.length, "bytes");
