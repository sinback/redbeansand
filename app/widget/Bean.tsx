import Gdk from "gi://Gdk?version=4.0"
import { Gtk } from "ags/gtk4"
import { timeFrozen } from "../lib/time"

/**
 * The hopping bean: 8 pre-rendered frames (bean-animation/build_assets.py,
 * 6x = 1920x1080, transparent), played at ~12 fps.
 *
 * Driven by a GTK tick callback, which only fires while the widget is being
 * drawn. When the redbeansand workspace is hidden, Hyprland stops sending
 * frame callbacks, so the animation costs nothing in the background.
 */

const FRAME_COUNT = 8
const FPS = 12
/** Pause between hops, holding frame 0 (the crouch). 0 = hop continuously, like bean_hop.gif. */
const REST_MS = 0

const FRAMES = Array.from({ length: FRAME_COUNT }, (_, i) =>
  Gdk.Texture.new_from_filename(`${SRC}/../assets/bean/hop_${i}.png`),
)

function frameAt(elapsedMs: number): number {
  const hopMs = (FRAME_COUNT * 1000) / FPS
  const cycle = elapsedMs % (hopMs + REST_MS)
  return cycle >= hopMs ? 0 : Math.floor(cycle / (1000 / FPS)) % FRAME_COUNT
}

function animate(pic: Gtk.Picture) {
  if (timeFrozen) return // hold frame 0
  let start = -1
  let shown = -1
  pic.add_tick_callback((_widget, clock) => {
    const t = clock.get_frame_time() / 1000 // µs -> ms
    if (start < 0) start = t
    const i = frameAt(t - start)
    if (i !== shown) pic.set_paintable(FRAMES[(shown = i)])
    return true // keep ticking
  })
}

export default function Bean() {
  return (
    <Gtk.Picture
      class="bean"
      $={animate}
      paintable={FRAMES[0]}
      contentFit={Gtk.ContentFit.COVER}
      canShrink
      // Purely decorative: let clicks fall through to whatever's underneath.
      canTarget={false}
    />
  )
}
