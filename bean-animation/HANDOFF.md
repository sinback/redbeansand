# Handoff: animated pixel bean for AGS

## Goal
Show a cute, spunky red kidney bean in an AGS (GTK) desktop setup, animated at anime-style ~12 fps. Fixed, pre-rendered frames are preferred over live CSS distortion.

## Files
| File | What it is |
|---|---|
| `bean.py` | Base renderer: shape, shading, palette, emphasis lines, mascot, backgrounds. **Required by `hop.py`.** |
| `hop.py` | Renders the 8-frame hop and preview. Imports `bean`, so keep both in one folder. |
| `bean_hop.gif` | Motion preview on teal |
| `bean_{teal,plum,cream}_6x.png` | Approved-look stills (user said "Good bean") |
| `bean_hop_frames.zip` | Optional, may not have been saved. `hop.py` regenerates the frames. |

## Running
- Needs Pillow. The user reports it is installed in the default pyenv environment.
- Run from the scripts' folder: `python hop.py`. It writes `frames/bean_0.png` to `bean_7.png`, `bean_hop.gif` and `hop_sheet.png`.
- `python bean.py` writes the stills.
- If AGS launches Python itself, check that it resolves to the pyenv interpreter. A desktop session may not load pyenv shims.

## Art spec
- Native canvas 320x180, nearest-neighbor upscaling only.
- Fully-lit bean `#700F0E` (user's color). Shading and gloss colors are in `BEAN` in `bean.py`.
- Emphasis lines: `#E0A72B` inside, `#E9832A` border (user's colors).
- Claude mascot `#D97757`, bottom right, on the stills.
- Warm light from the top left.
- Teal background `#173A40` was the assistant's recommendation. The user has not stated a choice.

## Current hop
- Frames are 960x540 (`SCALE = 3`), transparent, with lines and floor shadow baked in. No mascot.
- The canvas has a lot of empty space. For a bar or small widget, change `SCALE` and/or crop all frames to one shared box.
- Poses are in `POSES`: lift, length stretch, width stretch, bend, line reach.
- The two bottom emphasis lines are omitted to leave room for the floor.
- GIF timing alternates 80/90 ms, about 12 fps.

## AGS playback (sketch, untested)
Assumes AGS v3 with GTK4. **Confirm with `ags --version` first**; v1 configs differ a lot.

```tsx
import app from "ags/gtk4/app"
import Gtk from "gi://Gtk?version=4.0"
import Gdk from "gi://Gdk?version=4.0"
import GLib from "gi://GLib"

function animate(pic: Gtk.Picture, dir: string, count: number, fps = 12) {
  const frames = Array.from({ length: count }, (_, i) =>
    Gdk.Texture.new_from_filename(`${dir}/bean_${i}.png`))
  const start = GLib.get_monotonic_time()
  let shown = -1
  pic.add_tick_callback(() => {
    const t = (GLib.get_monotonic_time() - start) / 1e6
    const i = Math.floor(t * fps) % count
    if (i !== shown) pic.set_paintable(frames[(shown = i)])
    return GLib.SOURCE_CONTINUE
  })
}

app.start({
  css: `window.beanwin { background: transparent; }`,
  main() {
    return (
      <window visible class="beanwin">
        <Gtk.Picture canShrink={false}
          $={(self) => animate(self, "/path/to/frames", 8)} />
      </window>
    )
  },
})
```

Docs: https://aylur.github.io/ags/guide/quick-start.html and https://aylur.github.io/ags/guide/first-widgets.html

## Moods: mockups liked, not yet wired in
`python moods.py` renders three scared (`shiver`, `startle`, `cower`) and three angry
(`simmer`, `boil`, `stomp`) variants to `mockups/`, as GIFs on plum plus per-frame sheets.
sinback liked them; when the app uses moods, the variant will be chosen by contextual rules or
a random picker (undecided). The notes below are the original brief.

Suggested approach: one renderer fed per-mood settings for body shape, palette, movement and effects. The user agreed with both directions below.

**Scared**
- Vertically shrunken, less tilt and bend
- Palette blended partway toward gray, keeping light/dark contrast
- 1 art-pixel left/right jitter every frame
- `((` `))` arcs alternating between two positions
- Pale blue anime sweat drop that appears, slides, vanishes, repeats

**Angry**
- Puffed up, tilted forward, slightly hotter red
- Holds still, then shudders suddenly
- `\ /` mark pairs that rotate and swap big/small every 2 frames
- **Ikari māku (怒りマーク, anger mark 💢)** or `!`, popping in oversized then settling. Place it beside the bean or draw it in gold/orange so it doesn't vanish into the red.

## Open questions
- AGS version?
- Bar item or floating on the desktop?
- Angry brows? Suggestion: try the ikari māku alone first, then two slanted brows. Avoid a full face.
- What triggers each mood?
- Live parameter controls (sliders) were discussed. `bean.py` has no command-line flags or separate layer export yet.
