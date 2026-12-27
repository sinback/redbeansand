#!/usr/bin/env python3
"""Mood mockups: three scared and three angry beans. Run: python moods.py

Writes mockups/<name>.gif (3x, plum background) and mockups/<name>_sheet.png
(every frame, for checking poses). Run from any folder.
"""
import math
import os

from PIL import Image, ImageDraw

import bean

OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), "mockups")
SCALE = 3
FLOOR = 128
BG = bean.BACKGROUNDS["plum"][0]
HALF_LEN, HALF_WID = bean.HALF_LEN, bean.HALF_WID

GOLD = (bean.LINE_CORE, bean.LINE_EDGE)
SWEAT = ("#A9DDF2", "#4E86B8")
STEAM = ("#F4E9E2", "#B9A0B0")
DUST = ("#C9A9B8", "#80607A")
GLOOM = "#7F8FB8"


# ---- colors ---------------------------------------------------------------
def mix(a, b, t):
    return "#%02X%02X%02X" % tuple(
        round(x + (y - x) * t) for x, y in zip(bean.rgb(a), bean.rgb(b)))


def pale(t):
    """Palette pulled toward gray, keeping each shade's brightness (scared)."""
    out = {}
    for k, c in bean.BEAN.items():
        r, g, b = bean.rgb(c)
        lum = round(0.3 * r + 0.59 * g + 0.11 * b)
        gray = "#%02X%02X%02X" % (lum, lum, min(255, lum + 12))
        out[k] = mix(mix(c, gray, t), "#B4BAD6", t * 0.34)
    return out


HOT = {"outline": "#3A0208", "deep": "#62040A", "shadow": "#85070B",
       "mid": "#A80E0C", "lit": "#C9180F", "gloss": "#EE4A24",
       "glint": "#FFD0A0", "seam": "#FF9A70"}


def hot(t):
    """Palette pushed toward a hotter red (angry)."""
    return {k: mix(c, HOT[k], t) for k, c in bean.BEAN.items()}


# ---- body -----------------------------------------------------------------
class Body:
    """A posed bean standing on the floor (or `lift` pixels above it)."""

    def __init__(self, sl=1.0, sw=1.0, bend=18, tilt=24, dx=0, lift=0,
                 palette=None):
        bean.HALF_LEN, bean.HALF_WID = HALF_LEN * sl, HALF_WID * sw
        bean.BEND, bean.TILT_DEG = bend, tilt
        bean.CX, bean.CY = 160 + dx, 90
        bean.CY += FLOOR - lift - max(y for _, y in bean.bean_pixels())
        self.hs = bean.bean_pixels()
        self.pixels = bean.shade(self.hs)
        self.palette = palette or bean.BEAN
        self.cx, self.cy = bean.CX, round(bean.CY)
        self.lift = lift
        xs = [x for x, _ in self.hs]
        ys = [y for _, y in self.hs]
        self.left, self.right, self.top = min(xs), max(xs), min(ys)

    def draw(self, img):
        for xy, key in self.pixels.items():
            put(img, xy, self.palette[key])


# ---- drawing helpers ------------------------------------------------------
def put(img, xy, color):
    x, y = round(xy[0]), round(xy[1])
    if 0 <= x < bean.W and 0 <= y < bean.H:
        img.putpixel((x, y), bean.rgb(color))


def stamp(img, paint, colors):
    """paint(ImageDraw) fills a mask; draw it with a 1px edge color."""
    core, edge = colors
    mask = Image.new("1", (bean.W, bean.H), 0)
    paint(ImageDraw.Draw(mask))
    m = mask.load()
    for y in range(1, bean.H - 1):
        for x in range(1, bean.W - 1):
            if m[x, y]:
                inner = m[x-1, y] and m[x+1, y] and m[x, y-1] and m[x, y+1]
                put(img, (x, y), core if inner else edge)


def shadow(img, body, width=44):
    w = max(8, width - body.lift)
    ImageDraw.Draw(img).ellipse(
        (body.cx - w, FLOOR - 1, body.cx + w, FLOOR + 6),
        fill=bean.rgb(bean.BACKGROUNDS["plum"][1]))


def wedge(img, center, angle, r0, length, width, colors=GOLD):
    """One tapered emphasis line, pointing at `center`."""
    a = math.radians(angle)
    ux, uy = math.cos(a), -math.sin(a)
    tip = (center[0] + ux * r0, center[1] + uy * r0)
    ex, ey = tip[0] + ux * length, tip[1] + uy * length
    px, py = -uy * width / 2, ux * width / 2
    stamp(img, lambda d: d.polygon(
        [tip, (ex + px, ey + py), (ex + ux * 2, ey + uy * 2),
         (ex - px, ey - py)], fill=1), colors)


def arcs(img, x, y, side, spread, color, size=13):
    """A '((' or '))' pair of shiver arcs. side: -1 left, +1 right."""
    d = ImageDraw.Draw(img)
    for i in (0, 1):
        cx = x + side * (i * 7 + spread)
        r = size - i * 2
        box = (cx - 2 * r, y - r, cx, y + r) if side > 0 else (cx, y - r, cx + 2 * r, y + r)
        span = (-38, 38) if side > 0 else (142, 218)
        d.arc(box, *span, fill=bean.rgb(color), width=2)


def drop(img, x, y, r=4):
    """Anime sweat drop, round end down."""
    def paint(d):
        d.ellipse((x - r, y - r, x + r, y + r), fill=1)
        d.polygon([(x, y - r * 2.6), (x - r, y - 1), (x + r, y - 1)], fill=1)
    stamp(img, paint, SWEAT)
    for j in (0, 1):
        put(img, (x - r // 2, y - 1 + j), "#FFFFFF")


def anger_mark(img, x, y, r, colors=GOLD):
    """The ikari mark: four bent corners around a gap."""
    def paint(d):
        w = max(3, round(r * 0.36))
        g = r * 0.22                    # half the gap between corners
        for sx, sy, start in ((-1, -1, 0), (1, -1, 90), (1, 1, 180), (-1, 1, 270)):
            # quarter ring centred on the outer corner, bowing toward the middle
            cx, cy, rr = x + sx * (r + 1), y + sy * (r + 1), r + 1 - g
            d.arc((cx - rr, cy - rr, cx + rr, cy + rr), start, start + 90,
                  fill=1, width=w)
    stamp(img, paint, colors)


def exclaim(img, x, y, s=1.0, colors=GOLD):
    def paint(d):
        d.polygon([(x - 5 * s, y - 16 * s), (x + 5 * s, y - 16 * s),
                   (x + 2 * s, y + 4 * s), (x - 2 * s, y + 4 * s)], fill=1)
        d.ellipse((x - 3 * s, y + 8 * s, x + 3 * s, y + 14 * s), fill=1)
    stamp(img, paint, colors)


def puff(img, x, y, r, colors=STEAM):
    """A cluster of three circles: steam or dust."""
    def paint(d):
        for ox, oy, k in ((0, 0, 1.0), (-0.9, 0.35, 0.7), (0.85, 0.3, 0.75)):
            cx, cy, rr = x + ox * r, y + oy * r, r * k
            d.ellipse((cx - rr, cy - rr, cx + rr, cy + rr), fill=1)
    stamp(img, paint, colors)


def brows(img, body, dx, dy, pinch=0):
    """Two slanted brows, low in the middle. Offsets are from bean center."""
    d = ImageDraw.Draw(img)
    x, y = body.cx + dx, body.cy + dy
    for side in (-1, 1):
        inner = (x + side * (4 - pinch), y + 3 + pinch)
        outer = (x + side * 18, y - 6)
        # light rim underneath so the dark brow reads against the red
        d.line([(inner[0], inner[1] + 2), (outer[0], outer[1] + 2)],
               fill=bean.rgb(body.palette["gloss"]), width=4)
        d.line([inner, outer], fill=bean.rgb("#16020A"), width=4)


def canvas():
    return Image.new("RGB", (bean.W, bean.H), bean.rgb(BG))


# ---- scared ---------------------------------------------------------------
def scared_shiver():
    """Steady tremble: small, gray, (( )) arcs, a sweat drop that slides off."""
    frames = []
    for i in range(16):
        jitter = (-1, 1)[i % 2]
        b = Body(sl=0.92, sw=0.86, bend=13, tilt=10, dx=jitter, palette=pale(0.45))
        img = canvas()
        shadow(img, b, 40)
        b.draw(img)
        spread = 3 if (i // 2) % 2 else 0
        for side, x in ((-1, b.left - 8 - jitter), (1, b.right + 8 - jitter)):
            arcs(img, x, b.cy, side, spread, "#D9CBE0")
        if i < 11:          # appears, hangs, slides, vanishes
            slide = max(0, i - 4) ** 1.6
            drop(img, b.right - 4, b.top - 2 + slide, 3 if i == 0 else 5)
        frames.append((img, 80))
    return frames


def scared_startle():
    """Jumps out of its skin, lands, blanches and shakes."""
    #        lift   sl    sw   tilt  pale  ms
    poses = [(0,  1.00, 1.00, 24, 0.0, 500),
             (0,  1.12, 0.78, 20, 0.0, 80),     # flinch
             (14, 0.92, 1.14, 34, 0.1, 80),
             (22, 0.95, 1.10, 40, 0.2, 80),
             (24, 0.98, 1.05, 40, 0.3, 250),    # hang
             (15, 0.95, 1.06, 30, 0.4, 80),
             (0,  1.10, 0.78, 10, 0.5, 100)]
    poses += [(0, 0.92, 0.88, 10, 0.6, 80)] * 14
    frames = []
    for i, (lift, sl, sw, tilt, gray, ms) in enumerate(poses):
        shaking = i >= 7
        dx = (-2, 2)[i % 2] if shaking and i < 14 else (-1, 1)[i % 2] if shaking else 0
        b = Body(sl=sl, sw=sw, bend=15 if shaking else 18, tilt=tilt, dx=dx,
                 lift=lift, palette=pale(gray) if gray else None)
        img = canvas()
        shadow(img, b)
        b.draw(img)
        center = (b.cx, b.cy)
        if 2 <= i <= 5:
            grow = (0.6, 1.0, 1.1, 0.8)[i - 2]
            for ang in (25, 62, 118, 155):
                wedge(img, center, ang, 52, 16 * grow, 9 * grow)
        if 3 <= i <= 12:
            s = 1.5 if i == 3 else 1.1
            if i < 7:       # no headroom mid-jump, so it sits beside the bean
                exclaim(img, b.left - 24, 40, s)
            else:
                exclaim(img, b.cx - 4, 58, s)
        if shaking:         # beads of sweat flung off both sides
            k = (i - 7) % 5
            for side, x in ((-1, b.left), (1, b.right)):
                drop(img, x + side * (6 + 5 * k), b.cy - 18 - 5 * k + 1.8 * k * k, 3)
        frames.append((img, ms))
    return frames


def scared_cower():
    """Flattens and backs away under a cloud of gloom lines, with shudders."""
    frames = []
    for i in range(30):
        sink = min(1.0, i / 7) if i < 24 else max(0.0, (29 - i) / 6)
        shudder = i in (10, 11, 12, 13, 18, 19, 20, 21)
        dx = -round(16 * sink) + ((-1, 1)[i % 2] if shudder else 0)
        b = Body(sl=1.0 + 0.04 * sink, sw=1.0 - 0.28 * sink,
                 bend=18 - 10 * sink, tilt=24 - 30 * sink, dx=dx,
                 palette=pale(0.55 * sink))
        img = canvas()
        d = ImageDraw.Draw(img)
        # vertical gloom lines hanging from above, lengthening as it sinks
        for n, (ox, length) in enumerate(((-45, 24), (-33, 38), (-21, 30), (-9, 46),
                                          (3, 34), (15, 42), (27, 26), (39, 36))):
            h = length * sink + (2 if (i // 3 + n) % 2 else 0)
            if sink > 0.2:
                d.line([(160 - 16 + ox, 30), (160 - 16 + ox, 30 + h)],
                       fill=bean.rgb(GLOOM), width=2 if n % 2 else 1)
        shadow(img, b, 46)
        b.draw(img)
        if 8 <= i < 24:     # one fat drop rolling slowly down the end
            drop(img, b.right - 8, b.cy - 16 + (i - 8) * 1.3, 4)
        if shudder:
            for side, x in ((-1, b.left - 7), (1, b.right + 7)):
                arcs(img, x, b.cy + 4, side, (i % 2) * 2, "#D9CBE0", 10)
        frames.append((img, 90))
    return frames


# ---- angry ----------------------------------------------------------------
def angry_simmer():
    """Holds dead still, then shudders. Ikari mark pops in; \\ / marks twitch."""
    frames = []
    for i in range(24):
        burst = 12 <= i < 20
        dx = (-3, 3)[i % 2] if burst else 0
        breathe = 0.02 if burst else 0.005 * (i // 6)
        b = Body(sl=1.02 + breathe, sw=1.16 + breathe, bend=16, tilt=8, dx=dx,
                 palette=hot(0.55 if burst else 0.3))
        img = canvas()
        shadow(img, b, 48)
        b.draw(img)
        if i >= 3:
            r = {3: 17, 4: 15, 5: 11}.get(i, 13 if burst and i % 2 else 12)
            anger_mark(img, b.right + 12, b.top - 8, r)
        if burst:           # mirrored marks that swap big/small every 2 frames
            swap = (i // 2) % 2
            for side in (-1, 1):
                for n, ang in enumerate((4, -24)):
                    big = (n + swap) % 2
                    base = ang if side > 0 else 180 - ang
                    wedge(img, (b.cx, b.cy), base + (5 if swap else -5), 66,
                          20 if big else 11, 9 if big else 6)
        frames.append((img, 80))
    return frames


def angry_boil():
    """Heats up and swells until steam jets out, then deflates."""
    frames = []
    for i in range(28):
        if i < 14:          # build
            heat, dx = i / 13, (-1, 1)[i % 2] if i > 7 else 0
            swell = 0.26 * heat ** 2
        elif i < 22:        # blow
            heat, dx = 1.0, (-2, 2)[i % 2]
            swell = 0.14 if i > 14 else 0.34
        else:               # settle
            heat = (27 - i) / 6
            dx, swell = 0, 0.10 * heat
        b = Body(sl=1.0 + swell * 0.35, sw=1.0 + swell, bend=18 - 6 * heat,
                 tilt=18 - 6 * heat, dx=dx, palette=hot(heat))
        img = canvas()
        shadow(img, b, 46)
        b.draw(img)
        if i >= 14:
            age = i - 14
            for start in (0, 3, 6):     # three volleys from each side
                k = age - start
                if 0 <= k < 7:
                    r = max(2, (4, 7, 9, 9, 8, 6, 3)[k])
                    for side, x in ((-1, b.left), (1, b.right)):
                        puff(img, x + side * (8 + 8 * k), b.cy - 6 - 6 * k, r)
        if 14 <= i < 22:
            anger_mark(img, b.cx - 6, b.top - 18, 19 if i == 14 else 14)
        elif 8 <= i < 14 and i % 2:     # small warning mark while building
            anger_mark(img, b.cx - 6, b.top - 14, 8)
        frames.append((img, 250 if i == 13 else 80))
    return frames


def angry_stomp():
    """Brows down, hops and slams the floor, kicking up dust."""
    #        lift  sl    sw   tilt  ms
    poses = [(0,  1.02, 1.08, 14, 400),
             (0,  1.10, 0.90, 14, 90),
             (12, 0.95, 1.14, 18, 80),
             (22, 0.97, 1.10, 20, 80),
             (24, 1.00, 1.08, 20, 180),
             (10, 0.95, 1.14, 10, 60),
             (0,  1.20, 0.80, 4,  130),   # SLAM
             (0,  1.12, 0.92, 8,  80),
             (0,  0.99, 1.14, 12, 80),
             (0,  1.04, 1.04, 14, 80)]
    poses += [(0, 1.02, 1.08, 14, 80)] * 6
    frames = []
    for i, (lift, sl, sw, tilt, ms) in enumerate(poses):
        quake = {6: 3, 7: -3, 8: 2, 9: -1}.get(i, 0)
        b = Body(sl=sl, sw=sw, bend=15, tilt=tilt, lift=lift,
                 palette=hot(0.6 if 5 <= i <= 9 else 0.35))
        img = canvas()
        shadow(img, b, 48)
        b.draw(img)
        brows(img, b, 2, -2, pinch=2 if 5 <= i <= 9 else 0)
        if 6 <= i <= 11:
            k = i - 6
            for side, x in ((-1, b.left + 8), (1, b.right - 8)):
                r = (6, 8, 8, 6, 4, 2)[k]
                puff(img, x + side * (10 + 9 * k), FLOOR - r // 2 - k, r, DUST)
                if k < 3:   # impact streaks along the floor
                    for ang in ((8, 30) if side > 0 else (172, 150)):
                        wedge(img, (b.cx, FLOOR), ang, 74 + 6 * k, 22 - 6 * k, 8 - k)
        if i >= 8:
            anger_mark(img, b.right + 8, b.top - 6, 15 if i == 8 else 11)
        if quake:           # shake the whole picture on impact
            shaken = canvas()
            shaken.paste(img, (0, quake))
            img = shaken
        frames.append((img, ms))
    return frames


MOODS = {
    "scared_1_shiver": scared_shiver,
    "scared_2_startle": scared_startle,
    "scared_3_cower": scared_cower,
    "angry_1_simmer": angry_simmer,
    "angry_2_boil": angry_boil,
    "angry_3_stomp": angry_stomp,
}


def save(name, frames):
    big = [f.resize((bean.W * SCALE, bean.H * SCALE), Image.Resampling.NEAREST)
           for f, _ in frames]
    big[0].save(os.path.join(OUT, f"{name}.gif"), save_all=True, append_images=big[1:],
                loop=0, duration=[ms for _, ms in frames], disposal=1)
    cols = 6
    sheet = Image.new("RGB", (bean.W * cols, bean.H * math.ceil(len(frames) / cols)))
    for i, (f, _) in enumerate(frames):
        sheet.paste(f, ((i % cols) * bean.W, (i // cols) * bean.H))
    sheet.save(os.path.join(OUT, f"{name}_sheet.png"))


if __name__ == "__main__":
    os.makedirs(OUT, exist_ok=True)
    for name, make in MOODS.items():
        save(name, make())
        print(os.path.join(OUT, f"{name}.gif"))
