import app from "ags/gtk4/app"
import style from "./style.css"
import Home, { HOME_WINDOW } from "./widget/Home"

app.start({
  // Also determines the Wayland app id / Hyprland window class: io.Astal.redbeansand
  instanceName: "redbeansand",
  css: style,
  main() {
    Home()
  },
  // `ags request -i redbeansand <cmd>` lands here (used by bin/redbeansand).
  requestHandler(argv, res) {
    const [cmd] = argv
    switch (cmd) {
      case "show":
        app.get_window(HOME_WINDOW)?.present()
        return res("ok")
      case "hide":
        app.get_window(HOME_WINDOW)?.set_visible(false)
        return res("ok")
      default:
        return res(`unknown request: ${argv.join(" ")}`)
    }
  },
})
