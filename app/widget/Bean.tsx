import Gdk from "gi://Gdk?version=4.0"
import { Gtk } from "ags/gtk4"
import { onCleanup } from "ags"
import { timerFinished } from "../lib/notify"

/**
 * The bean. It stands still, and hops while a finished timer's notification
 * hasn't been dismissed. After the last hop it wobbles to a stop, cartoon style.
 *
 * Frames are pre-rendered (bean-animation/build_assets.py, 6x = 1920x1080,
 * transparent) and driven by a GTK tick callback, which only fires while the
 * widget is being drawn. When the redbeansand workspace is hidden, Hyprland
 * stops sending frame callbacks, so hopping costs nothing in the background.
 */

const FRAME_COUNT = 8
/** The hop was drawn for 12; this is a more excited bean. */
const FPS = 20
const BOING_FPS = 26

const load = (name: string) => Gdk.Texture.new_from_filename(`${SRC}/../assets/bean/${name}.png`)
const REST = load("rest")
const HOP = Array.from({ length: FRAME_COUNT }, (_, i) => load(`hop_${i}`))

/** Squash and stretch: splat, spring up too tall, then wobble less and less. */
const BOING = (() => {
  const [splat, flat, flattish, tallish, tall, tallest] = [0, 1, 2, 3, 4, 5].map((i) => load(`boing_${i}`))
  return [
    splat, flat, tall, tallest, tall, flattish,
    flat, flattish, tallish, tall, tallish, REST,
    flattish, flattish, REST, tallish,
  ]
})()

function animate(pic: Gtk.Picture) {
  let moving = false

  function hop() {
    if (moving || !timerFinished.peek() || !pic.get_settings().gtkEnableAnimations) return
    moving = true
    let boing = false
    let start = -1 // of the hopping, or of the boing
    let shown = -1
    pic.add_tick_callback((_widget, clock) => {
      const t = clock.get_frame_time() / 1_000_000 // µs -> s
      if (start < 0) start = t
      let i = Math.floor((t - start) * (boing ? BOING_FPS : FPS))
      if (i === shown) return true

      // Dismissed: land first, then boing. Another timer cuts the boing short.
      const landed = Math.floor(i / FRAME_COUNT) > Math.floor(shown / FRAME_COUNT)
      if (boing ? timerFinished.peek() : shown >= 0 && landed && !timerFinished.peek()) {
        boing = !boing
        start = t
        i = 0
      }
      shown = i
      if (boing && i >= BOING.length) {
        moving = false
        pic.set_paintable(REST)
        return false
      }
      pic.set_paintable(boing ? BOING[i] : HOP[i % FRAME_COUNT])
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
