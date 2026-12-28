import app from "ags/gtk4/app"
import style from "./style.css"
import Home, { HOME_WINDOW } from "./widget/Home"
import { refresh, startWatching } from "./lib/calendar"
import { closeSettings, openSettings } from "./widget/SettingsPanel"
import { startSyncPolling, syncNow } from "./lib/sync"
import { startClock } from "./lib/clock"
import { startNotifier } from "./lib/notifier"
import { loadClockFonts } from "./lib/clockFonts"
import { isLauncherOpen, openLauncher } from "./widget/Launcher"

app.start({
  // Also determines the Wayland app id / Hyprland window class: io.Astal.redbeansand
  instanceName: "redbeansand",
  css: style,
  main() {
    loadClockFonts(`${SRC}/..`)
    startClock()
    startWatching()
    startSyncPolling()
    startNotifier()
    Home()
  },
  // `ags request -i redbeansand <cmd>` lands here (used by bin/redbeansand).
  requestHandler(argv, res) {
    const [cmd] = argv
    switch (cmd) {
      case "show":
        app.get_window(HOME_WINDOW)?.present()
        void refresh()
        return res("ok")
      case "refresh":
        void refresh()
        return res("ok")
      case "sync":
        void syncNow()
        return res("ok")
      case "settings":
        app.get_window(HOME_WINDOW)?.present()
        if (argv[1] === "close") closeSettings()
        else if (isLauncherOpen()) return res("busy: the launcher is open")
        else openSettings()
        return res("ok")
      case "launcher":
        app.get_window(HOME_WINDOW)?.present()
        openLauncher()
        return res("ok")
      case "hide":
        app.get_window(HOME_WINDOW)?.set_visible(false)
        return res("ok")
      default:
        return res(`unknown request: ${argv.join(" ")}`)
    }
  },
})
