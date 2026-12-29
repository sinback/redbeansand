import GLib from "gi://GLib"
import { execAsync } from "ags/process"
import { popupBody, screenVisible } from "./popup"
import { retry, sleep } from "./retry"
import { formatTime, unixNow } from "./time"

/**
 * Notification popups, sent through the notification daemon (dunst) with
 * notify-send.
 *
 * They wait until the screen is on and unlocked: dunst can crash, and lose what
 * it was showing, when the monitor comes back.
 */

const ICON = `${SRC}/../assets/waybar-icon-44.png`

/** `at` is when the thing it's about happened, unix seconds. Defaults to now. */
export function notify(title: string, body: string, about: { at?: number } = {}) {
  showPopup(title, body, about.at ?? unixNow()).catch((e) => console.error(`notification popup failed: ${e}`))
}

async function checkScreen() {
  if (!GLib.getenv("HYPRLAND_INSTANCE_SIGNATURE")) return
  const [monitors, locked] = await Promise.all([
    execAsync(["hyprctl", "-j", "monitors"]),
    execAsync(["hyprctl", "-j", "locked"]),
  ])
  if (!screenVisible(monitors, locked)) throw new Error("the screen is off or locked")
}

async function untilScreenVisible() {
  let waited = false
  await retry(checkScreen, {
    retries: Infinity, // the laptop can stay locked for days
    baseMs: 500,
    maxMs: 5000,
    onRetry: () => (waited = true),
  })
  // Let dunst finish handling a monitor that just came back.
  if (waited) await sleep(1000)
}

// Shared, so popups that waited appear together and in order.
let waiting: Promise<void> | null = null
function screenReady() {
  return (waiting ??= untilScreenVisible().finally(() => (waiting = null)))
}

async function showPopup(title: string, body: string, at: number) {
  await screenReady()
  await execAsync(["notify-send", "-a", "redbeansand", "-i", ICON, title, popupBody(body, at, unixNow(), formatTime)])
}
