# render.py — draws "Thursday 3 December 2026", a one-day-in-news front page:
# a dark masthead, a numbers strip, 13 numbered flat-vector editorial scenes,
# a pinned world map, a dense "also" list and a footer — and writes entry.png
# (1024x1024, RGB). Run: python3 render.py
#
# Everything is drawn in code with Python + Pillow only, using REAL TrueType
# fonts (Liberation Serif/Sans, SIL OFL, copied into ./fonts/ so the render is
# reproducible from this repo alone). Illustrations are flat-vector drawings
# (rects, ellipses, polygons — drawings, not photos). Fully deterministic:
# no randomness, no clock, no environment variables, no network, no timestamps.

import math
import os
from PIL import Image, ImageDraw, ImageFont

BASE = os.path.dirname(os.path.abspath(__file__))
FONTS = os.path.join(BASE, "fonts")

W = 1024
H = 1024

# ---------------------------------------------------------------- palette
PAPER = (245, 241, 232)
INK = (20, 17, 14)
RED = (140, 28, 19)
GRAY = (90, 84, 76)
NAVY = (20, 33, 61)
NAVY2 = (30, 50, 88)
GOLD = (201, 162, 39)
BLUE = (29, 78, 137)
TEAL = (14, 124, 123)
BROWN = (122, 74, 33)
GREEN = (46, 107, 52)
PURPLE = (107, 63, 160)
RUST = (180, 85, 31)
SKY = (191, 217, 232)
SKY2 = (220, 233, 242)
SAND = (232, 220, 192)
SEA = (70, 130, 170)
SEA2 = (45, 95, 140)
WHITE = (255, 255, 255)
CREAM = (250, 246, 236)
ORANGE = (230, 126, 34)
FIRE = (242, 175, 41)
SMOKE = (60, 60, 66)
SMOKE2 = (96, 96, 104)
LIGHTGRAY = (200, 192, 172)
STEEL = (168, 186, 205)
STEEL2 = (150, 170, 192)
PALE_YELLOW = (245, 214, 130)

img = Image.new("RGB", (W, H), PAPER)
d = ImageDraw.Draw(img)

# ---------------------------------------------------------------- fonts
_cache = {}


def font(path, size):
    key = (path, size)
    if key not in _cache:
        _cache[key] = ImageFont.truetype(os.path.join(FONTS, path), size)
    return _cache[key]


def serif_b(size):
    return font("LiberationSerif-Bold.ttf", size)


def serif(size):
    return font("LiberationSerif-Regular.ttf", size)


def sans_b(size):
    return font("LiberationSans-Bold.ttf", size)


def sans(size):
    return font("LiberationSans-Regular.ttf", size)


# ---------------------------------------------------------------- canvas helpers

def rect(x, y, w, h, c):
    d.rectangle([x, y, x + w - 1, y + h - 1], fill=c)


def ellipse(cx, cy, rx, ry, c):
    d.ellipse([cx - rx, cy - ry, cx + rx, cy + ry], fill=c)


def circle(cx, cy, r, c):
    ellipse(cx, cy, r, r, c)


def ring(cx, cy, r, w, c):
    d.ellipse([cx - r, cy - r, cx + r, cy + r], outline=c, width=int(round(w)))


def poly(pts, c):
    d.polygon([(x, y) for x, y in pts], fill=c)


def tri(x0, y0, x1, y1, x2, y2, c):
    poly([(x0, y0), (x1, y1), (x2, y2)], c)


def line(x0, y0, x1, y1, w, c):
    d.line([(x0, y0), (x1, y1)], fill=c, width=int(round(w)))


def text(s, x, y, f, c):
    d.text((x, y), s, font=f, fill=c)


def text_w(s, f):
    return d.textlength(s, font=f)


def text_right(s, right_x, y, f, c):
    text(s, right_x - text_w(s, f), y, f, c)


def text_center(s, cx, y, f, c):
    text(s, cx - text_w(s, f) / 2, y, f, c)


def wrap(s, max_w, f, max_lines=None):
    """Greedy word wrap by measured width. Returns a list of lines."""
    words = s.split(" ")
    lines = []
    cur = ""
    for word in words:
        trial = word if not cur else cur + " " + word
        if text_w(trial, f) <= max_w or not cur:
            cur = trial
        else:
            lines.append(cur)
            cur = word
    if cur:
        lines.append(cur)
    if max_lines is not None:
        assert len(lines) <= max_lines, (
            "wrap overflow: %r needs %d lines (max %d) at width %d"
            % (s, len(lines), max_lines, max_w)
        )
        return lines[:max_lines]
    return lines


STATUS_COLORS = {
    "CONFIRMED": GREEN,
    "OFFICIAL": BLUE,
    "REPORTED": RUST,
    "CLAIM": PURPLE,
}


def status_tag(status, right_x, y, size=10):
    """Filled status tag, right-aligned to right_x. Returns its width."""
    c = STATUS_COLORS[status]
    f = sans_b(size)
    pad = 5
    w = text_w(status, f) + pad * 2
    h = size + 6
    rect(right_x - w, y, w, h, c)
    text(status, right_x - w + pad, y + 2, f, WHITE)
    return w


def badge(n, cx, cy, r, size):
    circle(cx, cy, r, RED)
    ring(cx, cy, r, 1.5, WHITE)
    text_center(str(n), cx, cy - size * 0.72, sans_b(size), WHITE)


def callout(value, label, color, x, y, w, h):
    """Callout box: big value over a small label, on a flat colour."""
    rect(x, y, w, h, color)
    if label == "":
        size = 26 if len(value) <= 5 else 21
        f = sans_b(size)
        text(value, x + (w - text_w(value, f)) / 2, y + (h - size) / 2 - 2, f, WHITE)
    else:
        vsize = 22 if len(value) <= 5 else 18
        lsize = 11
        vf = sans_b(vsize)
        lf = sans_b(lsize)
        total = vsize + 3 + lsize
        ty = y + (h - total) / 2
        text(value, x + (w - text_w(value, vf)) / 2, ty - 2, vf, WHITE)
        text(label, x + (w - text_w(label, lf)) / 2, ty + vsize + 3 - 2, lf, WHITE)


# ---------------------------------------------------------------- illustration helpers

def flame(x, y, s):
    tri(x - 0.55 * s, y, x, y - 1.5 * s, x + 0.55 * s, y, ORANGE)
    tri(x - 0.35 * s, y, x, y - s, x + 0.35 * s, y, FIRE)
    tri(x - 0.15 * s, y, x, y - 0.55 * s, x + 0.15 * s, y, (255, 240, 180))


def smoke(cx, cy, r):
    circle(cx, cy, r, SMOKE)
    circle(cx - r * 0.7, cy + r * 0.4, r * 0.75, SMOKE2)
    circle(cx + r * 0.7, cy + r * 0.35, r * 0.7, SMOKE2)
    circle(cx, cy - r * 0.6, r * 0.7, SMOKE2)


def windows(x, y, cols, rows, cw, ch, gap, c):
    for r in range(rows):
        for col in range(cols):
            rect(x + col * (cw + gap), y + r * (ch + gap), cw, ch, c)


def mountain(x, y, w, h, c, snow):
    tri(x, y + h, x + w / 2, y, x + w, y + h, c)
    if snow:
        tri(x + w / 2 - w * 0.14, y + h * 0.28, x + w / 2, y,
            x + w / 2 + w * 0.14, y + h * 0.28, WHITE)


def waves(x, y, w, c):
    for i in range(3):
        line(x + 4, y + i * 7, x + w - 4, y + i * 7, 1.5, c)

# ---------------------------------------------------------------- illustrations
# Flat-vector editorial drawings, all code. Each takes its box (x, y, w, h).


def illo_kyiv(x, y, w, h):
    """1. Kyiv — mall, golden-domed church, jets, smoke, fire."""
    rect(x, y, w, h, SKY)
    circle(x + w * 0.1, y + h * 0.16, h * 0.09, PALE_YELLOW)
    rect(x + w * 0.55, y + h * 0.3, w * 0.12, h * 0.42, STEEL)
    rect(x + w * 0.7, y + h * 0.22, w * 0.12, h * 0.5, STEEL2)
    rect(x + w * 0.84, y + h * 0.36, w * 0.12, h * 0.36, STEEL)
    # Golden-domed church.
    rect(x + w * 0.2, y + h * 0.42, w * 0.1, h * 0.3, CREAM)
    ellipse(x + w * 0.25, y + h * 0.42, w * 0.055, h * 0.09, GOLD)
    line(x + w * 0.25, y + h * 0.26, x + w * 0.25, y + h * 0.36, 2, GOLD)
    line(x + w * 0.225, y + h * 0.3, x + w * 0.275, y + h * 0.3, 2, GOLD)
    # Mall.
    rect(x + w * 0.34, y + h * 0.6, w * 0.42, h * 0.26, (226, 222, 210))
    windows(x + w * 0.37, y + h * 0.64, 6, 2, w * 0.045, h * 0.05, w * 0.012, BLUE)
    rect(x + w * 0.34, y + h * 0.56, w * 0.42, h * 0.04, RED)
    # Jets.
    tri(x + w * 0.08, y + h * 0.2, x + w * 0.14, y + h * 0.16, x + w * 0.1, y + h * 0.26, INK)
    tri(x + w * 0.3, y + h * 0.1, x + w * 0.36, y + h * 0.06, x + w * 0.32, y + h * 0.16, INK)
    # Smoke plume + fire over the mall.
    smoke(x + w * 0.62, y + h * 0.32, h * 0.13)
    smoke(x + w * 0.72, y + h * 0.18, h * 0.11)
    flame(x + w * 0.55, y + h * 0.6, h * 0.09)
    flame(x + w * 0.68, y + h * 0.6, h * 0.07)
    # Ground + two figures.
    rect(x, y + h * 0.86, w, h * 0.14, (120, 116, 108))
    circle(x + w * 0.45, y + h * 0.9, h * 0.03, INK)
    rect(x + w * 0.44, y + h * 0.92, w * 0.02, h * 0.06, INK)
    circle(x + w * 0.52, y + h * 0.9, h * 0.03, INK)
    rect(x + w * 0.51, y + h * 0.92, w * 0.02, h * 0.06, INK)


def illo_hormuz(x, y, w, h):
    """2. Hormuz — tanker, sea mine, explosion."""
    rect(x, y, w, h * 0.55, SKY2)
    rect(x, y + h * 0.55, w, h * 0.45, SEA)
    waves(x + w * 0.05, y + h * 0.62, w * 0.9, WHITE)
    waves(x + w * 0.1, y + h * 0.82, w * 0.8, (200, 225, 240))
    # Tanker.
    rect(x + w * 0.08, y + h * 0.5, w * 0.55, h * 0.16, (150, 40, 32))
    rect(x + w * 0.08, y + h * 0.46, w * 0.55, h * 0.05, (120, 30, 24))
    rect(x + w * 0.52, y + h * 0.3, w * 0.12, h * 0.17, CREAM)
    windows(x + w * 0.54, y + h * 0.33, 2, 2, w * 0.03, h * 0.04, w * 0.012, INK)
    rect(x + w * 0.4, y + h * 0.36, w * 0.05, h * 0.11, (90, 90, 96))
    smoke(x + w * 0.42, y + h * 0.26, h * 0.07)
    # Mine + blast.
    circle(x + w * 0.8, y + h * 0.66, h * 0.055, INK)
    for i in range(8):
        a = (i / 8) * math.pi * 2
        line(x + w * 0.8 + math.cos(a) * h * 0.05,
             y + h * 0.66 + math.sin(a) * h * 0.05,
             x + w * 0.8 + math.cos(a) * h * 0.1,
             y + h * 0.66 + math.sin(a) * h * 0.1, 2, INK)
    flame(x + w * 0.8, y + h * 0.58, h * 0.09)
    flame(x + w * 0.72, y + h * 0.6, h * 0.06)
    # Sun.
    circle(x + w * 0.88, y + h * 0.12, h * 0.07, PALE_YELLOW)


def illo_venezuela(x, y, w, h):
    """3. Venezuela — plane, flag, mountains, waving figure."""
    rect(x, y, w, h, SKY)
    mountain(x - w * 0.05, y + h * 0.45, w * 0.45, h * 0.55, (90, 140, 90), False)
    mountain(x + w * 0.35, y + h * 0.35, w * 0.5, h * 0.65, (70, 120, 75), False)
    mountain(x + w * 0.72, y + h * 0.5, w * 0.4, h * 0.5, (100, 150, 100), False)
    # Plane.
    ellipse(x + w * 0.42, y + h * 0.26, w * 0.2, h * 0.06, WHITE)
    tri(x + w * 0.62, y + h * 0.26, x + w * 0.74, y + h * 0.16, x + w * 0.72, y + h * 0.28, WHITE)
    tri(x + w * 0.3, y + h * 0.26, x + w * 0.24, y + h * 0.18, x + w * 0.3, y + h * 0.22, WHITE)
    rect(x + w * 0.2, y + h * 0.3, w * 0.05, h * 0.05, BLUE)
    windows(x + w * 0.3, y + h * 0.24, 4, 1, w * 0.02, h * 0.025, w * 0.012, INK)
    # Flag on a pole + waving figure.
    line(x + w * 0.78, y + h * 0.55, x + w * 0.78, y + h * 0.92, 2.5, INK)
    rect(x + w * 0.78, y + h * 0.55, w * 0.16, h * 0.055, (255, 204, 0))
    rect(x + w * 0.78, y + h * 0.605, w * 0.16, h * 0.055, (0, 56, 147))
    rect(x + w * 0.78, y + h * 0.66, w * 0.16, h * 0.055, (207, 24, 39))
    circle(x + w * 0.86, y + h * 0.63, h * 0.012, WHITE)
    circle(x + w * 0.7, y + h * 0.82, h * 0.035, (60, 50, 40))
    rect(x + w * 0.685, y + h * 0.85, w * 0.03, h * 0.1, (40, 60, 120))
    line(x + w * 0.7, y + h * 0.86, x + w * 0.76, y + h * 0.78, 2, (40, 60, 120))
    rect(x, y + h * 0.92, w, h * 0.08, (120, 140, 90))


def illo_nvidia(x, y, w, h):
    """4. Nvidia — capitol dome + green AI chip."""
    rect(x, y, w, h, SKY2)
    # Capitol.
    rect(x + w * 0.06, y + h * 0.55, w * 0.4, h * 0.4, CREAM)
    ellipse(x + w * 0.26, y + h * 0.55, w * 0.16, h * 0.22, CREAM)
    rect(x + w * 0.24, y + h * 0.28, w * 0.04, h * 0.08, INK)
    circle(x + w * 0.26, y + h * 0.26, h * 0.03, RED)
    for i in range(4):
        rect(x + w * (0.1 + i * 0.09), y + h * 0.6, w * 0.03, h * 0.3, (200, 195, 180))
    # Chip (circuit traces on its lower half, below the callout zone).
    rect(x + w * 0.58, y + h * 0.3, w * 0.34, h * 0.45, (20, 90, 40))
    rect(x + w * 0.62, y + h * 0.36, w * 0.26, h * 0.33, (40, 160, 70))
    for (tx, ty) in [(0.66, 0.64), (0.8, 0.68), (0.68, 0.72)]:
        circle(x + w * tx, y + h * ty, 1.8, WHITE)
    line(x + w * 0.66, y + h * 0.64, x + w * 0.8, y + h * 0.68, 1.5, WHITE)
    line(x + w * 0.8, y + h * 0.68, x + w * 0.68, y + h * 0.72, 1.5, WHITE)
    for i in range(4):
        rect(x + w * (0.6 + i * 0.085), y + h * 0.22, w * 0.045, h * 0.08, GOLD)
        rect(x + w * (0.6 + i * 0.085), y + h * 0.75, w * 0.045, h * 0.08, GOLD)
    rect(x, y + h * 0.95, w, h * 0.05, (120, 116, 108))


def illo_elnino(x, y, w, h):
    """5. El Nino — globe with hot band + thermometer."""
    rect(x, y, w, h, NAVY)
    circle(x + w * 0.38, y + h * 0.52, h * 0.36, (50, 120, 200))
    ellipse(x + w * 0.38, y + h * 0.52, h * 0.36, h * 0.1, (240, 90, 40))
    ellipse(x + w * 0.38, y + h * 0.52, h * 0.3, h * 0.06, (245, 170, 60))
    circle(x + w * 0.28, y + h * 0.38, h * 0.05, (120, 200, 240))
    circle(x + w * 0.48, y + h * 0.66, h * 0.04, (120, 200, 240))
    # Thermometer.
    rect(x + w * 0.74, y + h * 0.18, w * 0.08, h * 0.55, WHITE)
    rect(x + w * 0.765, y + h * 0.3, w * 0.03, h * 0.43, RED)
    circle(x + w * 0.78, y + h * 0.78, h * 0.09, RED)
    circle(x + w * 0.78, y + h * 0.78, h * 0.05, (200, 40, 30))
    for i in range(3):
        line(x + w * 0.82, y + h * (0.3 + i * 0.14), x + w * 0.87, y + h * (0.3 + i * 0.14), 1.5, INK)
    # Heat waves.
    for i in range(3):
        pts = [(x + w * (0.12 + i * 0.06), y + h * 0.82),
               (x + w * (0.16 + i * 0.06), y + h * 0.74),
               (x + w * (0.12 + i * 0.06), y + h * 0.66),
               (x + w * (0.16 + i * 0.06), y + h * 0.58)]
        d.line(pts, fill=ORANGE, width=2)


def illo_nepal(x, y, w, h):
    """6. Nepal — Himalayas + prayer flags."""
    rect(x, y, w, h, SKY)
    circle(x + w * 0.82, y + h * 0.16, h * 0.08, PALE_YELLOW)
    mountain(x - w * 0.05, y + h * 0.3, w * 0.45, h * 0.7, (90, 110, 140), True)
    mountain(x + w * 0.32, y + h * 0.12, w * 0.55, h * 0.88, (70, 90, 120), True)
    mountain(x + w * 0.72, y + h * 0.42, w * 0.4, h * 0.58, (110, 130, 155), True)
    # Prayer flags.
    line(x + w * 0.05, y + h * 0.18, x + w * 0.95, y + h * 0.3, 1.5, INK)
    flag_cols = [BLUE, WHITE, RED, GREEN, GOLD]
    for i in range(9):
        fx = x + w * (0.08 + i * 0.095)
        fy = y + h * (0.19 + i * 0.013)
        tri(fx, fy, fx + w * 0.05, fy + h * 0.005, fx + w * 0.025, fy + h * 0.09, flag_cols[i % 5])
    rect(x, y + h * 0.92, w, h * 0.08, (90, 120, 80))


def illo_india(x, y, w, h):
    """7. India — parliament + seat dots."""
    rect(x, y, w, h, (238, 226, 200))
    # Parliament building.
    rect(x + w * 0.12, y + h * 0.55, w * 0.76, h * 0.38, (200, 170, 120))
    ellipse(x + w * 0.5, y + h * 0.55, w * 0.2, h * 0.2, (170, 135, 90))
    rect(x + w * 0.48, y + h * 0.3, w * 0.04, h * 0.08, INK)
    for i in range(7):
        rect(x + w * (0.16 + i * 0.1), y + h * 0.62, w * 0.035, h * 0.28, (160, 125, 85))
    # Seat dots.
    dot_cols = [ORANGE, RED, BLUE, GREEN, GOLD]
    for r in range(3):
        for col in range(12):
            circle(x + w * (0.08 + col * 0.075), y + h * (0.1 + r * 0.09),
                   h * 0.025, dot_cols[(r + col) % 5])
    rect(x, y + h * 0.93, w, h * 0.07, (120, 116, 108))


def illo_famine(x, y, w, h):
    """8. Famine — wheat stalks + bowl."""
    rect(x, y, w, h, (242, 228, 190))
    # Wheat stalks.
    for i in range(5):
        sx = x + w * (0.16 + i * 0.17)
        line(sx, y + h * 0.92, sx, y + h * 0.3, 2.5, (150, 115, 50))
        for g in range(4):
            gy = y + h * (0.34 + g * 0.1)
            ellipse(sx - w * 0.03, gy, w * 0.025, h * 0.035, GOLD)
            ellipse(sx + w * 0.03, gy, w * 0.025, h * 0.035, GOLD)
        ellipse(sx, y + h * 0.26, w * 0.02, h * 0.045, GOLD)
    # Bowl.
    ellipse(x + w * 0.5, y + h * 0.88, w * 0.3, h * 0.08, BROWN)
    rect(x + w * 0.2, y + h * 0.86, w * 0.6, h * 0.02, BROWN)


def illo_gaza(x, y, w, h):
    """9. Gaza — blue helmets + flag."""
    rect(x, y, w, h, SKY2)
    # Tents row (background).
    for i in range(4):
        tri(x + w * (0.05 + i * 0.24), y + h * 0.75,
            x + w * (0.17 + i * 0.24), y + h * 0.5,
            x + w * (0.29 + i * 0.24), y + h * 0.75, (210, 200, 170))
    # Flag pole + UN-blue flag, clear of the callout at top-right.
    line(x + w * 0.3, y + h * 0.12, x + w * 0.3, y + h * 0.75, 2.5, INK)
    rect(x + w * 0.3, y + h * 0.12, w * 0.16, h * 0.16, (40, 90, 180))
    circle(x + w * 0.38, y + h * 0.2, h * 0.045, WHITE)
    # Blue helmets.
    for i in range(3):
        hx = x + w * (0.2 + i * 0.2)
        ellipse(hx, y + h * 0.82, w * 0.09, h * 0.07, (40, 90, 180))
        rect(hx - w * 0.09, y + h * 0.82, w * 0.18, h * 0.05, (30, 70, 150))
        circle(hx, y + h * 0.72, h * 0.035, (200, 170, 140))
    rect(x, y + h * 0.9, w, h * 0.1, (150, 140, 110))


def illo_europa(x, y, w, h):
    """10. Europa Clipper — space, Earth arc, probe."""
    rect(x, y, w, h, NAVY)
    # Stars.
    stars = [(0.08, 0.12), (0.2, 0.3), (0.32, 0.1), (0.55, 0.14), (0.7, 0.08),
             (0.88, 0.2), (0.12, 0.55), (0.6, 0.4), (0.9, 0.55), (0.45, 0.62),
             (0.75, 0.75), (0.25, 0.8)]
    for (sx, sy) in stars:
        circle(x + w * sx, y + h * sy, 1.6, WHITE)
    # Earth arc bottom-left: top cap of a circle, clipped to the box.
    ecx = x + w * 0.25
    ecy = y + h * 1.05
    er = h * 0.45
    arc = []
    for a in range(200, 341, 10):
        rad = math.radians(a)
        arc.append((ecx + math.cos(rad) * er, ecy + math.sin(rad) * er))
    arc.append((ecx + er * 0.94, y + h))
    arc.append((ecx - er * 0.94, y + h))
    poly(arc, (50, 120, 200))
    circle(x + w * 0.18, y + h * 0.88, h * 0.075, (80, 170, 90))
    circle(x + w * 0.36, y + h * 0.92, h * 0.07, (80, 170, 90))
    # Dashed trajectory, ending at the spacecraft.
    for i in range(8):
        t = i / 7
        circle(x + w * (0.28 + t * 0.18), y + h * (0.72 - t * 0.3), 2, GOLD)
    # Spacecraft: body + solar panels, clear of the callout.
    rect(x + w * 0.3, y + h * 0.36, w * 0.16, h * 0.1, (220, 220, 225))
    rect(x + w * 0.18, y + h * 0.38, w * 0.12, h * 0.06, (40, 80, 160))
    rect(x + w * 0.46, y + h * 0.38, w * 0.1, h * 0.06, (40, 80, 160))
    circle(x + w * 0.38, y + h * 0.41, h * 0.03, GOLD)
    tri(x + w * 0.46, y + h * 0.36, x + w * 0.56, y + h * 0.41, x + w * 0.46, y + h * 0.46, (180, 180, 190))


def illo_kim(x, y, w, h):
    """11. Kim train — night, moon, mountains, green train."""
    rect(x, y, w, h, (24, 38, 66))
    circle(x + w * 0.5, y + h * 0.12, h * 0.08, (240, 235, 210))
    circle(x + w * 0.47, y + h * 0.1, h * 0.065, (24, 38, 66))
    mountain(x - w * 0.05, y + h * 0.4, w * 0.5, h * 0.6, (16, 26, 48), True)
    mountain(x + w * 0.4, y + h * 0.5, w * 0.5, h * 0.5, (20, 32, 56), False)
    # Train.
    rect(x + w * 0.08, y + h * 0.62, w * 0.84, h * 0.2, (30, 110, 60))
    rect(x + w * 0.08, y + h * 0.62, w * 0.84, h * 0.05, (45, 140, 75))
    for i in range(6):
        rect(x + w * (0.13 + i * 0.13), y + h * 0.68, w * 0.07, h * 0.08, (255, 220, 120))
    rect(x + w * 0.86, y + h * 0.66, w * 0.06, h * 0.1, (200, 200, 210))
    # Tracks.
    line(x, y + h * 0.88, x + w, y + h * 0.88, 2.5, (140, 140, 150))
    line(x, y + h * 0.95, x + w, y + h * 0.95, 2.5, (140, 140, 150))
    for i in range(8):
        line(x + w * (0.04 + i * 0.12), y + h * 0.88, x + w * (0.04 + i * 0.12), y + h * 0.95, 2, (140, 140, 150))


def illo_syria(x, y, w, h):
    """12. Syria — warship, sea, blast."""
    rect(x, y, w, h * 0.5, SKY2)
    rect(x, y + h * 0.5, w, h * 0.5, SEA)
    waves(x + w * 0.05, y + h * 0.6, w * 0.9, WHITE)
    waves(x + w * 0.1, y + h * 0.85, w * 0.8, (200, 225, 240))
    # Warship.
    rect(x + w * 0.1, y + h * 0.48, w * 0.6, h * 0.14, (110, 118, 128))
    tri(x + w * 0.7, y + h * 0.48, x + w * 0.82, y + h * 0.56, x + w * 0.7, y + h * 0.62, (110, 118, 128))
    rect(x + w * 0.22, y + h * 0.34, w * 0.3, h * 0.14, (140, 148, 158))
    line(x + w * 0.3, y + h * 0.2, x + w * 0.3, y + h * 0.34, 3, (90, 98, 108))
    line(x + w * 0.44, y + h * 0.24, x + w * 0.44, y + h * 0.34, 3, (90, 98, 108))
    # Flag.
    rect(x + w * 0.3, y + h * 0.2, w * 0.09, h * 0.05, GREEN)
    # Blast at the stern + smoke.
    flame(x + w * 0.72, y + h * 0.48, h * 0.08)
    smoke(x + w * 0.76, y + h * 0.3, h * 0.08)
    circle(x + w * 0.85, y + h * 0.14, h * 0.06, PALE_YELLOW)


def illo_korea(x, y, w, h):
    """13. Korea — courthouse + Taegeuk flag."""
    rect(x, y, w, h, SKY2)
    # Courthouse.
    rect(x + w * 0.08, y + h * 0.5, w * 0.42, h * 0.42, CREAM)
    tri(x + w * 0.06, y + h * 0.5, x + w * 0.29, y + h * 0.3, x + w * 0.52, y + h * 0.5, (200, 190, 170))
    for i in range(4):
        rect(x + w * (0.12 + i * 0.09), y + h * 0.56, w * 0.03, h * 0.32, (180, 170, 150))
    # Taegeuk flag.
    rect(x + w * 0.58, y + h * 0.28, w * 0.36, h * 0.42, WHITE)
    ring(x + w * 0.76, y + h * 0.49, h * 0.1, 2, INK)
    circle(x + w * 0.76, y + h * 0.44, h * 0.05, RED)
    circle(x + w * 0.76, y + h * 0.54, h * 0.05, BLUE)
    for (bx, by) in [(0.61, 0.31), (0.88, 0.31), (0.61, 0.62), (0.88, 0.62)]:
        rect(x + w * bx, y + h * by, w * 0.05, h * 0.02, INK)
    rect(x, y + h * 0.92, w, h * 0.08, (120, 116, 108))


ILLOS = [illo_kyiv, illo_hormuz, illo_venezuela, illo_nvidia, illo_elnino,
         illo_nepal, illo_india, illo_famine, illo_gaza, illo_europa,
         illo_kim, illo_syria, illo_korea]

# ---------------------------------------------------------------- scene data
# All 13 stories happened or were first reported Thursday 3 December 2026.
# 1–2, 4–9 from the original brief; 3, 10–13 verified from reporting outlets.

SCENES = [
    {"n": 1, "tag": "UKRAINE · WAR", "tag_color": BLUE,
     "headline": "Russia pounds Kyiv for a third day running",
     "body": "A morning strike hits a mall in north Kyiv: four killed, 20 to hospital. Germany summons Russia's envoy.",
     "source": "BBC · GUARDIAN", "status": "CONFIRMED",
     "callout": ("4+", "KILLED"), "callout_color": RED, "pin": (28, 52), "big": True},
    {"n": 2, "tag": "MIDDLE EAST · SHIPPING", "tag_color": BROWN,
     "headline": "Iran's Guards say tanker hit mine",
     "body": "Tehran's drones and missiles have hit at least 15 ships since mid-November.",
     "source": "AL JAZEERA", "status": "CLAIM",
     "callout": ("15", "SHIPS"), "callout_color": RED, "pin": (58, 29), "big": True},
    {"n": 3, "tag": "AMERICAS · VENEZUELA", "tag_color": GREEN,
     "headline": "Gonzalez returns to Venezuela from exile",
     "body": "Widely seen as the 2024 winner, two years away. Greeted by Machado in Caracas.",
     "source": "AP · REUTERS", "status": "CONFIRMED",
     "callout": ("HOME", ""), "callout_color": GREEN, "pin": (-66.9, 10.5), "big": True},
    {"n": 4, "tag": "US · TECH", "tag_color": PURPLE,
     "headline": "Huang grilled on China chips",
     "body": "Nvidia chief admits his chips were smuggled to China.",
     "source": "REUTERS · SENATE", "status": "CONFIRMED",
     "callout": ("3", "HOURS"), "callout_color": PURPLE, "pin": (-77, 39), "big": False},
    {"n": 5, "tag": "WORLD · CLIMATE", "tag_color": TEAL,
     "headline": "Strongest El Nino since 1950",
     "body": "WMO sees it peaking in Dec-Jan, lasting into March.",
     "source": "WMO · BBC · REUTERS", "status": "OFFICIAL",
     "callout": ("RECORD", ""), "callout_color": TEAL, "pin": (-150, 0), "big": False},
    {"n": 6, "tag": "NEPAL · DISASTER", "tag_color": RUST,
     "headline": "Nepal declares 3,915 flood dead",
     "body": "3,915 lost in the August floods now counted dead.",
     "source": "REUTERS · CNN", "status": "CONFIRMED",
     "callout": ("3,915", "DEAD"), "callout_color": RUST, "pin": (90, 34), "big": False},
    {"n": 7, "tag": "ASIA · PARLIAMENT", "tag_color": BROWN,
     "headline": "India votes for a bigger Parliament",
     "body": "Upper house passes it, 177-65; the states must still ratify.",
     "source": "PTI · THE HINDU", "status": "CONFIRMED",
     "callout": ("177-65", "PASSED"), "callout_color": BROWN, "pin": (76, 24), "big": False},
    {"n": 8, "tag": "AFRICA · HUNGER", "tag_color": GREEN,
     "headline": "UN famine warning for three nations",
     "body": "Guterres seeks $2.8bn to stop hunger in the Horn and Sudan.",
     "source": "UN · AL JAZEERA", "status": "OFFICIAL",
     "callout": ("$2.8BN", "APPEAL"), "callout_color": GREEN, "pin": (30, 13), "big": False},
    {"n": 9, "tag": "GAZA · HUMANITARIAN", "tag_color": BLUE,
     "headline": "Force due in Gaza in 60 days",
     "body": "Its commander says troops will enter Gaza in two months.",
     "source": "AL JAZEERA", "status": "OFFICIAL",
     "callout": ("60", "DAYS"), "callout_color": BLUE, "pin": (36, 33), "big": False},
    {"n": 10, "tag": "SPACE · SCIENCE", "tag_color": NAVY,
     "headline": "Europa Clipper swings past Earth",
     "body": "Closest pass 20:14 UTC, 3,200 km over the Atlantic.",
     "source": "NASA · AP", "status": "OFFICIAL",
     "callout": ("3,200", "KM"), "callout_color": NAVY, "pin": (-30, 15), "big": False},
    {"n": 11, "tag": "N. KOREA · DIPLOMACY", "tag_color": GREEN,
     "headline": "Kim Jong Un ends China state visit",
     "body": "Two days of talks with Xi in Tianjin; special train home.",
     "source": "KCNA · XINHUA", "status": "CONFIRMED",
     "callout": ("BY TRAIN", ""), "callout_color": GREEN, "pin": (115, 41), "big": False},
    {"n": 12, "tag": "MIDDLE EAST · CONFLICT", "tag_color": RED,
     "headline": "Navy chief killed in Saudi Arabia",
     "body": "Exercise accident, states say; Syrians blame Houthis.",
     "source": "REUTERS · AP", "status": "OFFICIAL",
     "callout": ("4", "DEAD"), "callout_color": RED, "pin": (46, 16), "big": False},
    {"n": 13, "tag": "S. KOREA · JUSTICE", "tag_color": PURPLE,
     "headline": "Ex-first lady's 5-year term stands",
     "body": "Kim Keon Hee's gifts case closes; nine years in total.",
     "source": "SBS NEWS", "status": "CONFIRMED",
     "callout": ("5", "YEARS"), "callout_color": PURPLE, "pin": (131, 34), "big": False},
]


def fit_size(s, sizes, max_w):
    """Largest font size in `sizes` whose text fits max_w (sans bold)."""
    for size in sizes:
        if text_w(s, sans_b(size)) <= max_w:
            return size
    return sizes[-1]


def draw_scene(s, x, y, w, h):
    big = s["big"]
    illo_h = 110 if big else 62
    tag_f = sans_b(13 if big else 11)
    head_f = serif_b(21 if big else 16)
    body_f = sans(13 if big else 12)
    src_f = sans(11 if big else 10)
    tag_h = 16 if big else 14
    head_lh = 26 if big else 20
    body_lh = 17 if big else 15
    src_h = 13 if big else 12

    tag_y = y + illo_h + 6
    head_y = tag_y + tag_h + 4
    head_lines = wrap(s["headline"], w - 8, head_f, 2)
    body_y = head_y + len(head_lines) * head_lh + 4
    body_lines = wrap(s["body"], w - 4, body_f, 3 if big else 2)
    src_y = body_y + len(body_lines) * body_lh + 5
    assert src_y + src_h <= y + h - 6, "scene %d overflows bottom" % s["n"]

    ILLOS[s["n"] - 1](x, y, w, illo_h)
    # Badge top-left, callout inside the illustration.
    if big:
        badge(s["n"], x + 16, y + 16, 13, 15)
        value, label = s["callout"]
        callout(value, label, s["callout_color"], x + 8, y + illo_h - 52, 104, 44)
    else:
        badge(s["n"], x + 12, y + 12, 10, 12)
        value, label = s["callout"]
        # Small callout box, top-right; value size fits the box.
        cw, ch = 80, 34
        cx, cy = x + w - cw - 6, y + 6
        rect(cx, cy, cw, ch, s["callout_color"])
        if label == "":
            vs = fit_size(value, [20, 18, 16, 14, 12], cw - 8)
            vf = sans_b(vs)
            text(value, cx + (cw - text_w(value, vf)) / 2, cy + (ch - vs) / 2 - 2, vf, WHITE)
        else:
            vs = fit_size(value, [19, 17, 15, 13], cw - 8)
            vf = sans_b(vs)
            lf = sans_b(10)
            total = vs + 3 + 10
            ty = cy + (ch - total) / 2
            text(value, cx + (cw - text_w(value, vf)) / 2, ty - 2, vf, WHITE)
            text(label, cx + (cw - text_w(label, lf)) / 2, ty + vs + 3 - 2, lf, WHITE)
    # Tag, headline, body, source + status.
    text(s["tag"], x, tag_y, tag_f, s["tag_color"])
    hy = head_y
    for ln in head_lines:
        text(ln, x, hy, head_f, INK)
        hy += head_lh
    by = body_y
    for ln in body_lines:
        text(ln, x, by, body_f, INK)
        by += body_lh
    text(s["source"], x, src_y, src_f, GRAY)
    status_tag(s["status"], x + w, src_y, 9 if big else 8)


# ---------------------------------------------------------------- masthead

rect(0, 0, W, 78, NAVY)
text("THE WORLD ON ONE DAY", 12, 4, sans_b(13), GOLD)
text_right("29 DATED STORIES · 13 DRAWN SCENES · 16 IN BRIEF · SOURCED",
           W - 12, 4, sans_b(12), (200, 210, 225))
title = "Thursday 3 December 2026"
title_f = serif_b(56)
text_center(title, W / 2, 20, title_f, WHITE)
rect(0, 78, W, 2, GOLD)

# Ticker.
ticker = ("DRONE HITS A KYIV MALL · NOVEMBER FIRST MONTH PAST 2°C · "
          "INDIA BACKS 850-SEAT PARLIAMENT · NEPAL DECLARES 3,915 DEAD")
ticker_size = fit_size(ticker, [15, 14, 13, 12], 1000)
text(ticker, 12, 86, sans_b(ticker_size), RED)
rect(0, 103, W, 1, INK)

# ---------------------------------------------------------------- numbers strip

NUMBERS = [
    ("4+", "killed in a Kyiv mall strike"),
    ("$2.8BN", "UN famine appeal for the Horn of Africa"),
    ("3,915", "Nepal flood missing declared dead"),
    ("60 DAYS", "until troops enter Gaza"),
    ("15", "ships hit near Hormuz since mid-Nov"),
    ("1950", "El Nino strongest since records began"),
]

text("THURSDAY IN NUMBERS", 12, 106, sans_b(16), RED)
rect(12, 122, 1000, 1, RED)
cell_w = 1000 / 6
for i in range(6):
    cx = 12 + i * cell_w
    num, cap = NUMBERS[i]
    text(num, cx + 4, 126, sans_b(26), RED)
    lines = wrap(cap, cell_w - 8, sans(12), 2)
    ly = 152
    for ln in lines:
        text(ln, cx + 4, ly, sans(12), INK)
        ly += 13
    if i > 0:
        rect(cx, 126, 1, 44, LIGHTGRAY)
rect(0, 180, W, 1, INK)

# ---------------------------------------------------------------- scenes

# Row A: 3 large scenes (1, 2, 3), y 182..448.
draw_scene(SCENES[0], 12, 182, 404, 266)
draw_scene(SCENES[1], 428, 182, 288, 266)
draw_scene(SCENES[2], 728, 182, 284, 266)
rect(0, 451, W, 1, INK)

# Row B: scenes 4–8, y 455..640.
bw = 196
gap = (1000 - 5 * bw) / 4
for i in range(5):
    draw_scene(SCENES[3 + i], 12 + i * (bw + gap), 455, bw, 185)
rect(0, 643, W, 1, INK)

# Row C: scenes 9–13, y 647..832.
for i in range(5):
    draw_scene(SCENES[8 + i], 12 + i * (bw + gap), 647, bw, 185)

# ---------------------------------------------------------------- map

MAP_X = 12
MAP_Y = 838
MAP_W = 296
MAP_H = 114
MAP_TITLE_H = 16


def project(lon, lat):
    mx = MAP_X + ((lon + 180) / 360) * MAP_W
    my = MAP_Y + MAP_TITLE_H + ((72 - lat) / 127) * (MAP_H - MAP_TITLE_H)
    return mx, my


rect(MAP_X, MAP_Y, MAP_W, MAP_TITLE_H, NAVY)
text("ON THE MAP · NUMBERS MATCH", MAP_X + 6, MAP_Y + 3, sans_b(12), WHITE)
rect(MAP_X, MAP_Y + MAP_TITLE_H, MAP_W, MAP_H - MAP_TITLE_H, SKY2)

# Continents as flat shapes (lon/lat polygons).
CONTINENTS = [
    # North America.
    [(-168, 66), (-140, 70), (-120, 72), (-95, 72), (-80, 73), (-60, 60),
     (-55, 47), (-70, 42), (-75, 35), (-81, 26), (-97, 26), (-105, 20),
     (-95, 16), (-86, 12), (-80, 9), (-95, 18), (-110, 23), (-125, 40),
     (-125, 48), (-140, 60), (-155, 58), (-168, 66)],
    # South America.
    [(-79, 9), (-75, 10), (-62, 11), (-52, 5), (-50, 0), (-41, -3), (-35, -8),
     (-40, -20), (-48, -28), (-58, -35), (-65, -41), (-70, -54), (-74, -40),
     (-72, -20), (-77, -12), (-81, -4), (-80, 1), (-79, 9)],
    # Europe.
    [(-10, 36), (-9, 43), (-2, 48), (0, 51), (5, 53), (8, 57), (10, 59),
     (18, 56), (21, 55), (24, 58), (28, 71), (31, 70), (40, 68), (50, 69),
     (44, 66), (40, 60), (33, 56), (30, 46), (28, 44), (23, 40), (19, 42),
     (12, 44), (3, 42), (-2, 37), (-9, 37), (-10, 36)],
    # Africa.
    [(-6, 35), (10, 37), (11, 34), (20, 32), (32, 31), (35, 28), (43, 12),
     (51, 11), (48, 1), (41, -2), (40, -10), (35, -18), (33, -26), (26, -34),
     (19, -35), (16, -28), (12, -18), (9, -1), (9, 4), (-8, 5), (-17, 15),
     (-17, 21), (-16, 28), (-10, 31), (-6, 35)],
    # Asia.
    [(40, 68), (50, 69), (60, 70), (70, 73), (80, 73), (100, 77), (120, 73),
     (140, 72), (160, 70), (178, 65), (170, 60), (162, 56), (156, 51),
     (142, 50), (135, 43), (127, 40), (122, 32), (120, 25), (109, 18),
     (105, 9), (100, 6), (97, 16), (92, 21), (88, 22), (80, 13), (76, 8),
     (73, 20), (66, 25), (61, 25), (57, 26), (52, 28), (48, 30), (44, 29),
     (40, 36), (36, 36), (30, 36), (27, 40), (23, 40), (26, 44), (28, 45),
     (30, 46), (35, 50), (40, 60), (40, 68)],
    # Australia.
    [(114, -22), (122, -14), (132, -11), (142, -11), (146, -19), (153, -27),
     (150, -37), (140, -38), (130, -32), (124, -33), (115, -35), (114, -22)],
]

for poly_pts in CONTINENTS:
    poly([project(lo, la) for (lo, la) in poly_pts], (228, 214, 178))

# Pins 1–13. Pins in a crowd are offset with a thin leader line back to a
# dot on the true point; the offsets keep no two pins closer than 20 px.
PIN_OFFSET = {
    1: (0, -12), 2: (8, -16), 6: (6, -14), 7: (5, 12), 8: (-9, 12),
    9: (-20, -10), 11: (7, -12), 12: (-2, 16), 13: (10, 12),
}
for s in SCENES:
    tx, ty = project(s["pin"][0], s["pin"][1])
    ox, oy = PIN_OFFSET.get(s["n"], (0, 0))
    px, py = tx + ox, ty + oy
    if ox != 0 or oy != 0:
        line(tx, ty, px, py, 1.5, RED)
        circle(tx, ty, 2, RED)
    circle(px, py, 5, RED)
    ring(px, py, 5, 1.5, WHITE)
    text_center(str(s["n"]), px, py - 5, sans_b(10), WHITE)
text("PINS MATCH DRAWN STORIES; 5 IS GLOBAL.", MAP_X, MAP_Y + MAP_H + 4, sans(11), GRAY)

# ---------------------------------------------------------------- also list

ALSO_X = 320
ALSO_Y = 838
ALSO_W = 692
ALSO_H = 114

ALSO = [
    (14, "US", "Jobless claims hit 181,000", "REUTERS", "OFFICIAL"),
    (15, "BRAZIL", "Congress enacts security law", "UPI", "OFFICIAL"),
    (16, "GAZA", "Storm floods camps; boy, 5, dies", "BBC", "CONFIRMED"),
    (17, "AUSTRALIA", "M5.3 quake off Mackay", "GEOSCIENCE", "OFFICIAL"),
    (18, "MARKETS", "Bitcoin sinks 14% on warning", "CNN", "REPORTED"),
    (19, "ETHIOPIA", "Lawmakers clear Abiy's path", "BBC", "REPORTED"),
    (20, "LEBANON", "Hezbollah backers clash", "REUTERS", "CONFIRMED"),
    (21, "US", "Trump grants 63 pardons", "AP", "OFFICIAL"),
    (22, "MEXICO", "Mayors held in cartel sweep", "REUTERS", "REPORTED"),
    (23, "CANADA", "Carney drops climate target", "UPI", "OFFICIAL"),
    (24, "CLIMATE", "First month past 2°C", "COPERNICUS", "OFFICIAL"),
    (25, "TECH", "Giants back quantum switch", "FAST CO.", "REPORTED"),
    (26, "YEMEN", "Houthis claim Saudi strike", "AP", "CLAIM"),
    (27, "HORMUZ", "US stops a dozen drones a day", "NYT", "REPORTED"),
    (28, "SYRIA", "Seven more hurt in incident", "REUTERS", "REPORTED"),
    (29, "VENEZUELA", "Machado seeks vote", "AL JAZEERA", "REPORTED"),
]

rect(ALSO_X, ALSO_Y, ALSO_W, 16, NAVY)
text("ALSO ON THURSDAY 3 DECEMBER", ALSO_X + 6, ALSO_Y + 3, sans_b(12), WHITE)
text_right("16 MORE STORIES · ALL SOURCED", ALSO_X + ALSO_W - 6, ALSO_Y + 3, sans_b(11), GOLD)

col_w = 342
row_h = 12
top = ALSO_Y + 22
for i, (n, place, head, outlet, status) in enumerate(ALSO):
    col = 0 if i < 8 else 1
    row = i % 8
    rx = ALSO_X + col * (col_w + 8)
    ry = top + row * row_h
    right = ALSO_X + (col + 1) * col_w + col * 8
    tag_f = sans_b(8)
    tag_w = text_w(status, tag_f) + 10
    limit = right - tag_w - 8
    status_tag(status, right, ry - 1, 8)
    num_txt = "%d %s " % (n, place)
    text(num_txt, rx, ry, sans_b(11), RED)
    bx = rx + text_w(num_txt, sans_b(11))
    head_f = sans(11)
    text(head, bx, ry, head_f, INK)
    head_w = text_w(head, head_f)
    out_f = sans(10)
    text(outlet, bx + head_w + 4, ry, out_f, GRAY)
    assert bx + head_w + 4 + text_w(outlet, out_f) <= limit, \
        "also row %d touches its status tag" % n

# ---------------------------------------------------------------- footer

rect(12, 968, 1000, 26, CREAM)
rect(12, 968, 1000, 2, RED)
rect(12, 992, 1000, 2, RED)
rect(12, 968, 2, 26, RED)
rect(1010, 968, 2, 26, RED)
line1 = ("ONE DAY ONLY: EVERY STORY HERE HAPPENED OR WAS FIRST REPORTED "
         "THURSDAY 3 DECEMBER 2026 (ANY TIME ZONE).")
text(line1, 22, 974, sans_b(12), RED)
line2 = ("LEFT OUT, NOT 3 DEC: SENATE EPSTEIN-FILES VOTE (2 DEC) · "
         "224 DEAD IN BOAT CAPSIZE OFF MAURITANIA (1 DEC) · "
         "SUPREME COURT AR-15 HEARING (2 DEC)")
text(line2, 12, 998, sans(12), INK)
line3 = ("DRAWINGS, NOT PHOTOS · CONFIRMED: TWO OR MORE OUTLETS · "
         "OFFICIAL: AN AUTHORITY'S STATEMENT · REPORTED: ONE OUTLET · "
         "CLAIM: ONE SIDE'S ACCOUNT")
text(line3, 12, 1012, sans(11), GRAY)

# ---------------------------------------------------------------- write

img.save(os.path.join(BASE, "entry.png"), "PNG", compress_level=9)
print("wrote entry.png")
