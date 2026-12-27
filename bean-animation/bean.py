#!/usr/bin/env python3
"""Spunky red bean, 320x180 pixel art. Tweak the knobs below, then run: python bean.py"""
import math
from PIL import Image, ImageDraw

W, H = 320, 180

# ---- knobs -------------------------------------------------------------
CX, CY      = 160, 90      # bean center
HALF_LEN    = 50           # half length of bean
HALF_WID    = 27           # half width of bean
BEND        = 18           # curvature: higher = sassier
TILT_DEG    = 24           # jaunty angle (positive = right end up)
LIGHT       = (-0.55, -0.65, 0.52)   # from top-left, toward viewer
GLOSS       = True         # wet cooked-bean highlights
DROP_SHADOW = True

BEAN = {
    "outline": "#22030F",
    "deep":    "#380617",
    "shadow":  "#4C0914",
    "mid":     "#5F0C11",
    "lit":     "#700F0E",  # your fully-lit color
    "gloss":   "#A32D20",
    "glint":   "#F2B49A",
    "seam":    "#C9806A",
}
LINE_CORE, LINE_EDGE = "#E0A72B", "#E9832A"
CLAUDE = "#D97757"

BACKGROUNDS = {            # name: (background, drop shadow)
    "teal":  ("#173A40", "#102C33"),
    "plum":  ("#2B1630", "#1F0F25"),
    "cream": ("#F2E3C2", "#DCC59D"),
}

# (angle in degrees, 0 = right, counterclockwise; inner radius; length; outer width)
LINES = [
    (8, 68, 24, 9), (38, 62, 19, 8), (68, 50, 24, 9), (100, 47, 17, 8),
    (137, 57, 24, 9), (174, 66, 22, 9), (207, 66, 19, 8), (244, 50, 23, 9),
    (281, 47, 17, 8), (322, 58, 23, 9),
]
# ------------------------------------------------------------------------


def height(x, y):
    """Height of the bean's surface at a pixel, or None if outside."""
    t = math.radians(TILT_DEG)
    dx, dy = x - CX, y - CY
    u = dx * math.cos(t) - dy * math.sin(t)     # along the bean
    v = dx * math.sin(t) + dy * math.cos(t)     # across (down is +)
    s = u / HALF_LEN
    if abs(s) >= 1:
        return None
    v += BEND * (s * s - 0.42)                  # ends droop down / lift up
    wid = HALF_WID * (1 + 0.015 * s)             # one end a bit chubbier
    r = abs(s) ** 2.5 + abs(v / wid) ** 2.1
    if r >= 1:
        return None
    return HALF_WID * 0.95 * math.sqrt(1 - r)


def bean_pixels():
    hs = {}
    for y in range(H):
        for x in range(W):
            h = height(x + 0.5, y + 0.5)
            if h is not None:
                hs[x, y] = h
    return hs


def shade(hs):
    ll = math.sqrt(sum(c * c for c in LIGHT))
    L = [c / ll for c in LIGHT]
    hv = (L[0], L[1], L[2] + 1)                  # half vector for gloss
    hl = math.sqrt(sum(c * c for c in hv))
    out = {}
    for (x, y), h in hs.items():
        if any((x + i, y + j) not in hs for i, j in ((1, 0), (-1, 0), (0, 1), (0, -1))):
            out[x, y] = "outline"
            continue
        gx = (hs.get((x + 1, y), 0) - hs.get((x - 1, y), 0)) / 2
        gy = (hs.get((x, y + 1), 0) - hs.get((x, y - 1), 0)) / 2
        n = (-gx, -gy, 1)
        nl = math.sqrt(sum(c * c for c in n))
        n = [c / nl for c in n]
        d = sum(a * b for a, b in zip(n, L))
        spec = sum(a * b for a, b in zip(n, hv)) / hl
        if GLOSS and spec > 0.993:
            key = "glint"
        elif GLOSS and spec > 0.965:
            key = "gloss"
        elif d > 0.54:
            key = "lit"
        elif d > 0.32:
            key = "mid"
        elif d > 0.08:
            key = "shadow"
        else:
            key = "deep"
        t = math.radians(TILT_DEG)
        u = (x + .5 - CX) * math.cos(t) - (y + .5 - CY) * math.sin(t)
        v = (x + .5 - CX) * math.sin(t) + (y + .5 - CY) * math.cos(t)
        s = u / HALF_LEN
        v += BEND * (s * s - 0.42)
        off = v + HALF_WID * 0.74              # distance from the seam's centerline
        if -0.30 < s < 0.34 and abs(off) < 1.7 * (1 - ((s - 0.02) / 0.32) ** 2):
            key = "seam"
        out[x, y] = key
    return out


def draw_lines(img):
    mask = Image.new("1", (W, H), 0)
    d = ImageDraw.Draw(mask)
    for ang, r0, length, width in LINES:
        a = math.radians(ang)
        ux, uy = math.cos(a), -math.sin(a)
        tip = (CX + ux * r0, CY + uy * r0)
        ex, ey = CX + ux * (r0 + length), CY + uy * (r0 + length)
        px, py = -uy * width / 2, ux * width / 2
        d.polygon([tip, (ex + px, ey + py), (ex + ux * 2, ey + uy * 2), (ex - px, ey - py)], fill=1)
    m = mask.load()
    for y in range(1, H - 1):
        for x in range(1, W - 1):
            if m[x, y]:
                inner = m[x-1, y] and m[x+1, y] and m[x, y-1] and m[x, y+1]
                img.putpixel((x, y), rgb(LINE_CORE if inner else LINE_EDGE))


CLAUDE_GUY = [
    "..############..",
    "..############..",
    "..##.######.##..",
    "..##.######.##..",
    "################",
    "################",
    "..############..",
    "..############..",
    "...#.#....#.#...",
    "...#.#....#.#...",
]


def rgb(h):
    return tuple(int(h[i:i + 2], 16) for i in (1, 3, 5))


def render(bg, shadow):
    img = Image.new("RGB", (W, H), rgb(bg))
    hs = bean_pixels()
    if DROP_SHADOW:
        for x, y in hs:
            img.putpixel((x + 5, y + 6), rgb(shadow))
    draw_lines(img)
    for xy, key in shade(hs).items():
        img.putpixel(xy, rgb(BEAN[key]))
    ox, oy = W - 16 - 7, H - 10 - 6
    for j, row in enumerate(CLAUDE_GUY):
        for i, c in enumerate(row):
            if c == "#":
                img.putpixel((ox + i, oy + j), rgb(CLAUDE))
            elif j in (2, 3):   # eyes
                if 2 <= i <= 13:
                    img.putpixel((ox + i, oy + j), rgb("#1F0F0C"))
    return img


if __name__ == "__main__":
    for name, (bg, sh) in BACKGROUNDS.items():
        im = render(bg, sh)
        im.save(f"bean_{name}.png")
        im.resize((W * 6, H * 6), Image.NEAREST).save(f"bean_{name}_6x.png")
