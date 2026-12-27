"""8-frame hop. Writes transparent frames to frames/ and a preview GIF. Run: python hop.py"""
import os
from PIL import Image, ImageDraw
import bean

SCALE = 3
FLOOR = 128                      # y where the bean lands
# (lift px, length stretch, width stretch, bend, line reach)
POSES = [
    ( 0, 1.10, 0.82, 16, 1.05),  # squash
    ( 4, 0.94, 1.10, 19, 1.00),  # launch
    (11, 0.95, 1.08, 19, 1.04),
    (15, 1.00, 1.00, 18, 1.07),
    (16, 1.02, 0.97, 18, 1.08),  # apex
    (13, 1.00, 1.00, 18, 1.05),
    ( 5, 0.95, 1.08, 19, 1.00),  # fall
    ( 0, 1.07, 0.88, 17, 1.03),  # impact
]
BASE = (bean.HALF_LEN, bean.HALF_WID, list(bean.LINES))


def frame(lift, sl, sw, bend, reach):
    length, width, lines = BASE
    bean.HALF_LEN, bean.HALF_WID, bean.BEND = length * sl, width * sw, bend
    bean.CX, bean.CY = 160, 90
    bottom = max(y for _, y in bean.bean_pixels())
    bean.CY = 90 + FLOOR - lift - bottom          # keep feet on the floor
    pixels = bean.shade(bean.bean_pixels())

    img = Image.new("RGBA", (bean.W, bean.H))
    w = 44 - lift                                 # shadow shrinks as bean rises
    ImageDraw.Draw(img).ellipse((160 - w, FLOOR - 1, 160 + w, FLOOR + 6), fill=(0, 0, 0, 80))
    # skip the two bottom lines, the floor lives there
    bean.LINES = [(a, r * reach, n, wd) for a, r, n, wd in lines if not 230 < a < 300]
    bean.draw_lines(img)
    for xy, key in pixels.items():
        img.putpixel(xy, bean.rgb(bean.BEAN[key]) + (255,))
    return img


def main(scale=SCALE, out="frames", preview=True):
    os.makedirs(out, exist_ok=True)
    frames = []
    for i, pose in enumerate(POSES):
        f = frame(*pose)
        size = (bean.W * scale, bean.H * scale)
        f.resize(size, Image.NEAREST).save(f"{out}/bean_{i}.png")
        frames.append(f)
    if not preview:
        return
    size = (bean.W * SCALE, bean.H * SCALE)
    previews = []
    for f in frames:
        bg = Image.new("RGBA", f.size, bean.rgb(bean.BACKGROUNDS["teal"][0]) + (255,))
        bg.alpha_composite(f)
        previews.append(bg.convert("RGB").resize(size, Image.NEAREST))

    # GIF timing is in 10 ms steps, so mix 80 and 90 to average about 12 fps
    previews[0].save("bean_hop.gif", save_all=True, append_images=previews[1:], loop=0,
                     duration=[80, 80, 90, 80, 80, 90, 80, 90])
    sheet = Image.new("RGB", (1280, 360))
    for i, p in enumerate(previews):
        sheet.paste(p.resize((320, 180), Image.NEAREST), ((i % 4) * 320, (i // 4) * 180))
    sheet.save("hop_sheet.png")


if __name__ == "__main__":
    import argparse
    ap = argparse.ArgumentParser(description=__doc__)
    ap.add_argument("--scale", type=int, default=SCALE, help="nearest-neighbor upscale factor")
    ap.add_argument("--out", default="frames", help="output directory for bean_N.png frames")
    ap.add_argument("--no-preview", action="store_true", help="skip bean_hop.gif and hop_sheet.png")
    a = ap.parse_args()
    main(a.scale, a.out, not a.no_preview)
