import app from "ags/gtk4/app"
import { Gdk, Gtk } from "ags/gtk4"
import Gio from "gi://Gio"
import { createPoll } from "ags/time"
import CalendarCard from "./CalendarCard"
import Clock from "./Clock"
import Framed from "./Framed"
import { settings } from "../lib/settingsStore"
import Bean from "./Bean"
import SettingsPanel, { SettingsScrim, closeSettings, openSettings, settingsOpen } from "./SettingsPanel"
import { createComputed } from "ags"
import { LauncherMessage, LauncherPrompt, LauncherScrim, LauncherTerminal, isLauncherOpen, launcherKey, launcherOpen, openLauncher } from "./Launcher"
import { isLauncherKey } from "../lib/terminal"
import { nowLocal } from "../lib/time"
import { syncError, syncInfo, syncNow, syncTooltipText, syncing } from "../lib/sync"

export const HOME_WINDOW = "home"

// SRC is the directory containing app.ts (injected by `ags run`).
// Plum background + mascot, no bean: the bean is animated on top (Bean.tsx).
const BACKDROP = Gio.File.new_for_path(`${SRC}/../assets/bean/backdrop_plum.png`)

// Spins while a sync runs (manual or timer); tinted after a failed sync.
const syncButtonClass = createComputed(() => {
  const classes = ["icon-button", "sync-button"]
  if (syncing() || syncInfo()?.active) classes.push("syncing")
  else if (syncError()) classes.push("sync-error")
  return classes.join(" ")
})

/**
 * The redbeansand "home" window. It's a regular toplevel (not a layer-shell
 * surface) so Hyprland can tile it onto the dedicated redbeansand workspace,
 * where it acts as that workspace's backdrop + widget area.
 */
export default function Home() {
  const today = createPoll("", 60_000, () =>
    nowLocal().format("%A, %B %-d")!,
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
      <Gtk.EventControllerKey
        onKeyPressed={(_c, keyval, _code, state) => {
          if (keyval === Gdk.KEY_Escape && settingsOpen.peek()) {
            closeSettings()
            return true
          }
          if (isLauncherKey(keyval, state) && !settingsOpen.peek() && !isLauncherOpen()) {
            openLauncher()
            return true
          }
          return launcherKey(keyval)
        }}
      />
      <Gtk.Overlay class={settings.as((s) => `theme-${s.appearance.theme}`)}>
        <Gtk.Picture
          class="wallpaper"
          file={BACKDROP}
          contentFit={Gtk.ContentFit.COVER}
          canShrink
        />
        <Bean $type="overlay" />
        <Framed
          $type="overlay"
          class="card"
          // Modal settings and launcher: keep keyboard focus and clicks out of the card.
          sensitive={createComputed(() => !settingsOpen() && !launcherOpen())}
          halign={Gtk.Align.END}
          valign={Gtk.Align.CENTER}
        >
          <box class="card-header">
            <box orientation={Gtk.Orientation.VERTICAL} hexpand>
              <label class="title" label="redbeansand" xalign={0} />
              <label class="subtitle" label={today} xalign={0} />
            </box>
            <box class="header-buttons" valign={Gtk.Align.START} spacing={2}>
              <button
                class={syncButtonClass}
                tooltipText={syncTooltipText}
                onClicked={() => void syncNow()}
              >
                <Gtk.Image iconName="view-refresh-symbolic" />
              </button>
              <button
                class="icon-button"
                tooltipText="Settings: choose which calendars to show"
                onClicked={openSettings}
              >
                <Gtk.Image iconName="emblem-system-symbolic" />
              </button>
            </box>
          </box>
          <CalendarCard />
        </Framed>
        <Clock $type="overlay" />
        <SettingsScrim $type="overlay" />
        <SettingsPanel $type="overlay" />
        <LauncherScrim $type="overlay" />
        <LauncherPrompt $type="overlay" />
        <LauncherTerminal $type="overlay" />
        <LauncherMessage $type="overlay" />
      </Gtk.Overlay>
    </Gtk.Window>
  )
}
