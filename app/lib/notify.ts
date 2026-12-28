import { execAsync } from "ags/process"

/** Desktop notification through the notification daemon (dunst). */

const ICON = `${SRC}/../assets/waybar-icon-44.png`

export function notify(summary: string, body: string) {
  execAsync(["notify-send", "-a", "redbeansand", "-i", ICON, summary, body]).catch((e) =>
    console.error(`notify-send failed: ${e}`),
  )
}
