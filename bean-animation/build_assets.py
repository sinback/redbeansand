#!/usr/bin/env python3
"""Render the bean art the redbeansand app uses into ../assets/bean/.

    python build_assets.py            (needs Pillow; run with the pyenv python)

Writes, all at 6x (1920x1080, which the home window shows at 1:1, so no
runtime scaling blurs the pixels):
  rest.png                 the bean standing still, transparent like the hop frames
  hop_0.png .. hop_7.png   transparent hop frames (bean, lines, floor shadow)
  boing_0.png .. boing_5.png   squashed flat to stretched tall, for the wobble after
                           the last hop (app/widget/Bean.tsx has the order)
  backdrop_plum.png        plum background + Claude mascot, no bean
"""
import os
from PIL import Image

import bean
import hop

SCALE = 6
REST = (0, 1.00, 1.00, 18, 1.00)  # on the floor, unstretched (see hop.POSES)
BOING = (0.64, 0.86, 0.94, 1.05, 1.11, 1.22)  # height, flattest to tallest


def boing_pose(height):
    """On the floor; gets longer as it gets flatter, so the bean keeps its size."""
    return (0, height ** -0.5, height, 18 - 11 * (1 - height), 1 + 0.2 * (1 - height))
OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "assets", "bean")


def backdrop(name="plum"):
    bg = bean.BACKGROUNDS[name][0]
    img = Image.new("RGB", (bean.W, bean.H), bean.rgb(bg))
    # Same mascot placement as bean.render().
    ox, oy = bean.W - 16 - 7, bean.H - 10 - 6
    for j, row in enumerate(bean.CLAUDE_GUY):
        for i, c in enumerate(row):
            if c == "#":
                img.putpixel((ox + i, oy + j), bean.rgb(bean.CLAUDE))
            elif j in (2, 3) and 2 <= i <= 13:  # eyes
                img.putpixel((ox + i, oy + j), bean.rgb("#1F0F0C"))
    return img


def main():
    os.makedirs(OUT, exist_ok=True)
    backdrop().resize((bean.W * SCALE, bean.H * SCALE), Image.Resampling.NEAREST).save(
        os.path.join(OUT, "backdrop_plum.png"), optimize=True)
    poses = {"rest": REST, **{f"hop_{i}": pose for i, pose in enumerate(hop.POSES)},
             **{f"boing_{i}": boing_pose(h) for i, h in enumerate(BOING)}}
    for name, pose in poses.items():
        f = hop.frame(*pose)
        f.resize((bean.W * SCALE, bean.H * SCALE), Image.Resampling.NEAREST).save(
            os.path.join(OUT, f"{name}.png"), optimize=True)
    print(f"wrote {len(poses)} frames + backdrop to {os.path.normpath(OUT)}")


if __name__ == "__main__":
    main()
