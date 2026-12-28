import app from "ags/gtk4/app"
import style from "./style.css"
import Home, { HOME_WINDOW } from "./widget/Home"
import { refresh, startWatching } from "./lib/calendar"
import { closeSettings, openSettings } from "./widget/SettingsPanel"
import { startSyncPolling, syncNow } from "./lib/sync"
import { startClock } from "./lib/clock"
import { startNotifier } from "./lib/notifier"
import { loadClockFonts } from "./lib/clockFonts"
import { startTimer, startTimers } from "./lib/timerStore"
import { parseSequence } from "./lib/timers"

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
    startTimers()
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
        else openSettings()
        return res("ok")
      case "timer": {
        const steps = parseSequence(argv.slice(1).join(" "))
        if (!steps || !startTimer(steps)) return res("usage: timer 25m Work, 5m Break")
        return res("ok")
      }
      case "hide":
        app.get_window(HOME_WINDOW)?.set_visible(false)
        return res("ok")
      default:
        return res(`unknown request: ${argv.join(" ")}`)
    }
  },
})
