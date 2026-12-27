import app from "ags/gtk4/app"
import { Gtk } from "ags/gtk4"
import GLib from "gi://GLib"
import Gio from "gi://Gio"
import { createPoll } from "ags/time"
import CalendarCard from "./CalendarCard"

export const HOME_WINDOW = "home"

// SRC is the directory containing app.ts (injected by `ags run`).
const WALLPAPER = Gio.File.new_for_path(`${SRC}/../assets/wallpaper-plum.png`)

/**
 * The redbeansand "home" window. It's a regular toplevel (not a layer-shell
 * surface) so Hyprland can tile it onto the dedicated redbeansand workspace,
 * where it acts as that workspace's backdrop + widget area.
 */
export default function Home() {
  const today = createPoll("", 60_000, () =>
    GLib.DateTime.new_now_local().format("%A, %B %-d")!,
  )

  return (
    <Gtk.Window
      name={HOME_WINDOW}
      title="redbeansand"
      application={app}
      visible
      // Closing (e.g. SUPER+C) just hides it; the app keeps running so the
      // waybar icon can bring it back instantly.
      onCloseRequest={(self) => {
        self.visible = false
        return true
      }}
    >
      <Gtk.Overlay>
        <Gtk.Picture
          class="wallpaper"
          file={WALLPAPER}
          contentFit={Gtk.ContentFit.COVER}
          canShrink
        />
        <box
          $type="overlay"
          class="card"
          orientation={Gtk.Orientation.VERTICAL}
          halign={Gtk.Align.END}
          valign={Gtk.Align.CENTER}
        >
          <label class="title" label="redbeansand" xalign={0} />
          <label class="subtitle" label={today} xalign={0} />
          <CalendarCard />
        </box>
      </Gtk.Overlay>
    </Gtk.Window>
  )
}
