import Gdk from "gi://Gdk?version=4.0"
import { Gtk } from "ags/gtk4"
import { onCleanup } from "ags"
import { timerFinished } from "../lib/notify"

/**
 * The bean. It stands still, and hops while a finished timer's notification
 * hasn't been dismissed.
 *
 * Frames are pre-rendered (bean-animation/build_assets.py, 6x = 1920x1080,
 * transparent) and driven by a GTK tick callback, which only fires while the
 * widget is being drawn. When the redbeansand workspace is hidden, Hyprland
 * stops sending frame callbacks, so hopping costs nothing in the background.
 */

const FRAME_COUNT = 8
/** The hop was drawn for 12; this is a more excited bean. */
const FPS = 20

const load = (name: string) => Gdk.Texture.new_from_filename(`${SRC}/../assets/bean/${name}.png`)
const REST = load("rest")
const HOP = Array.from({ length: FRAME_COUNT }, (_, i) => load(`hop_${i}`))

function animate(pic: Gtk.Picture) {
  let hopping = false

  function hop() {
    if (hopping || !timerFinished.peek() || !pic.get_settings().gtkEnableAnimations) return
    hopping = true
    let start = -1
    let shown = -1
    pic.add_tick_callback((_widget, clock) => {
      const t = clock.get_frame_time() / 1_000_000 // µs -> s
      if (start < 0) start = t
      const i = Math.floor((t - start) * FPS)
      if (i === shown) return true
      // Dismissed: land first, then stop.
      const landed = Math.floor(i / FRAME_COUNT) > Math.floor(shown / FRAME_COUNT)
      if (landed && !timerFinished.peek()) {
        hopping = false
        pic.set_paintable(REST)
        return false
      }
      pic.set_paintable(HOP[(shown = i) % FRAME_COUNT])
      return true // keep ticking
    })
  }

  hop()
  onCleanup(timerFinished.subscribe(hop))
}

export default function Bean() {
  return (
    <Gtk.Picture
      class="bean"
      $={animate}
      paintable={REST}
      contentFit={Gtk.ContentFit.COVER}
      canShrink
      // Purely decorative: let clicks fall through to whatever's underneath.
      canTarget={false}
    />
  )
}
