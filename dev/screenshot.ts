/** Renders the home window to a PNG and quits. Run through dev/screenshot. */
import app from "ags/gtk4/app"
import { Gtk } from "ags/gtk4"
import GLib from "gi://GLib"
import Graphene from "gi://Graphene"
import system from "system"
import style from "../app/style.css"
import { error, loaded, refresh, reloadCalendars } from "../app/lib/calendar"
import { loadClockFonts } from "../app/lib/clockFonts"
import Home, { HOME_WINDOW } from "../app/widget/Home"
import { openSettings } from "../app/widget/SettingsPanel"
import { openLauncher } from "../app/widget/Launcher"

const [out, size, showSettings, launch] = system.programArgs
const [width, height] = size.split("x").map(Number)

function sleep(ms: number) {
  return new Promise<void>((resolve) => {
    GLib.timeout_add(GLib.PRIORITY_DEFAULT, ms, () => {
      resolve()
      return GLib.SOURCE_REMOVE
    })
  })
}

/** Wait until the widget has been through n more frames. */
function frames(widget: Gtk.Widget, n: number) {
  return new Promise<void>((resolve, reject) => {
    const timeout = GLib.timeout_add(GLib.PRIORITY_DEFAULT, 30_000, () => {
      reject(new Error("the window stopped drawing"))
      return GLib.SOURCE_REMOVE
    })
    widget.add_tick_callback(() => {
      widget.queue_draw()
      if (n-- > 0) return true
      GLib.source_remove(timeout)
      resolve()
      return false
    })
  })
}

/** Exit from the main loop: system.exit() inside a promise callback hangs. */
function exit(code: number) {
  GLib.idle_add(GLib.PRIORITY_DEFAULT, () => {
    system.exit(code)
    return GLib.SOURCE_REMOVE
  })
}

async function capture() {
  const win = app.get_window(HOME_WINDOW)!
  // Broadway's screen is 1024x768; a minimum size is what makes it go bigger.
  win.decorated = false
  win.set_size_request(width, height)
  const paintable = new Gtk.WidgetPaintable({ widget: win })

  await reloadCalendars()
  void refresh() // returns early if Home already started one, hence the wait
  for (let i = 0; !loaded.peek(); i++) {
    if (i >= 200) throw new Error("calendar data never loaded")
    await sleep(100)
  }
  if (error.peek()) throw new Error(`calendar: ${error.peek()}`)
  if (showSettings === "1") openSettings()
  if (launch !== "0") {
    openLauncher()
    if (launch !== "/") {
      // Type the command and press Return, then give the program time to draw.
      const entry = win.get_focus()!.get_parent() as Gtk.Entry
      entry.set_text(launch)
      entry.emit("activate")
      await sleep(8_000)
    }
  }
  await frames(win, 4) // the first lays out the loaded data; the rest let it settle

  const [w, h] = [win.get_width(), win.get_height()]
  if (w !== width || h !== height) throw new Error(`window is ${w}x${h}, wanted ${size}`)
  const snapshot = new Gtk.Snapshot()
  paintable.snapshot(snapshot, w, h)
  const node = snapshot.to_node()
  if (!node) throw new Error("the window hasn't drawn anything")
  const area = new Graphene.Rect()
  area.init(0, 0, w, h)
  win.get_native()!.get_renderer()!.render_texture(node, area).save_to_png(out)
}

app.start({
  instanceName: "redbeansand-screenshot",
  css: style,
  main() {
    loadClockFonts(`${SRC}/..`)
    Home()
    capture()
      .then(() => exit(0))
      .catch((e) => {
        printerr(`screenshot: ${e}`)
        exit(1)
      })
  },
})
