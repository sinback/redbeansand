import Gio from "gi://Gio"
import GLib from "gi://GLib"
import { createState } from "ags"
import { execAsync } from "ags/process"
import { addNotice, parseNotices, popupBody, screenVisible, serializeNotices, type Notice } from "./notices"
import { retry, sleep } from "./retry"
import { formatTime, unixNow } from "./time"

/**
 * Notifications. Each one goes two places:
 *
 * - `notices`, the list on the timer card, where it stays until dismissed.
 *   Saved to $XDG_STATE_HOME/redbeansand/notices.json (override:
 *   RBS_NOTICES_FILE).
 * - a popup from the notification daemon (dunst), once the screen is on and
 *   unlocked. The popup is a courtesy: the list doesn't depend on dunst, which
 *   can crash and lose what it was showing when the monitor comes back.
 */

export const NOTICES_FILE =
  GLib.getenv("RBS_NOTICES_FILE") ?? `${GLib.get_user_state_dir()}/redbeansand/notices.json`
const ICON = `${SRC}/../assets/waybar-icon-44.png`

function load(): Notice[] {
  let text: string | null = null
  try {
    const [ok, bytes] = GLib.file_get_contents(NOTICES_FILE)
    if (ok) text = new TextDecoder().decode(bytes)
  } catch (e) {
    if (!(e instanceof GLib.Error && e.matches(GLib.FileError, GLib.FileError.NOENT))) {
      console.error(`notices: can't read ${NOTICES_FILE}: ${e}`)
    }
  }
  const { notices, warning } = parseNotices(text)
  if (warning) console.warn(`notices: ${NOTICES_FILE}: ${warning}`)
  return notices
}

/** Newest first. */
export const [notices, setNoticesState] = createState<Notice[]>(load())

/** A timer finished and its notification hasn't been dismissed. */
export const timerFinished = notices.as((ns) => ns.some((n) => n.finishedTimer !== undefined))

function commit(next: Notice[]) {
  setNoticesState(next)
  try {
    GLib.mkdir_with_parents(GLib.path_get_dirname(NOTICES_FILE), 0o755)
    GLib.file_set_contents(NOTICES_FILE, serializeNotices(next)) // atomic
  } catch (e) {
    console.error(`notices: can't write ${NOTICES_FILE}: ${e}`)
  }
}

export function notify(title: string, body: string, about: { at?: number; finishedTimer?: string } = {}) {
  const notice: Notice = { id: GLib.uuid_string_random(), title, body, at: unixNow(), ...about }
  commit(addNotice(notices.peek(), notice))
  showPopup(notice).catch((e) => console.error(`notification popup failed: ${e}`))
}

function dismissWhere(match: (n: Notice) => boolean) {
  const current = notices.peek()
  const next = current.filter((n) => !match(n))
  if (next.length !== current.length) commit(next)
}

export const dismissNotice = (id: string) => dismissWhere((n) => n.id === id)
export const dismissTimerNotices = (timerId: string) => dismissWhere((n) => n.finishedTimer === timerId)
export const dismissAllNotices = () => dismissWhere(() => true)

// --- popups -----------------------------------------------------------------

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

const DUNST = "org.freedesktop.Notifications"
const DUNST_PATH = "/org/freedesktop/Notifications"
const CLOSED_BY_USER = 2

/** Popups on screen: the daemon's id -> notice id. */
const popups = new Map<number, string>()

let listening = false
/** Dismissing the popup dismisses the notice; a popup timing out doesn't. */
function listenForClosed() {
  if (listening) return
  listening = true
  Gio.DBus.session.signal_subscribe(
    DUNST, DUNST, "NotificationClosed", DUNST_PATH, null, Gio.DBusSignalFlags.NONE,
    (_bus, _sender, _path, _iface, _signal, params) => {
      const [id, reason] = params.deepUnpack() as [number, number]
      const notice = popups.get(id)
      popups.delete(id)
      if (notice && reason === CLOSED_BY_USER) dismissNotice(notice)
    },
  )
  // A restarted daemon hands out the same ids again.
  Gio.bus_watch_name(Gio.BusType.SESSION, DUNST, Gio.BusNameWatcherFlags.NONE, null, () => popups.clear())
}

async function showPopup(notice: Notice) {
  await screenReady()
  if (!notices.peek().includes(notice)) return // dismissed while waiting
  listenForClosed()
  const id = await new Promise<number>((resolve, reject) => {
    Gio.DBus.session.call(
      DUNST, DUNST_PATH, DUNST, "Notify",
      new GLib.Variant("(susssasa{sv}i)", [
        "redbeansand", 0, ICON, notice.title, popupBody(notice, unixNow(), formatTime), [], {}, -1,
      ]),
      new GLib.VariantType("(u)"), Gio.DBusCallFlags.NONE, -1, null,
      (_bus, result) => {
        try {
          resolve((Gio.DBus.session.call_finish(result).deepUnpack() as [number])[0])
        } catch (e) {
          reject(e)
        }
      },
    )
  })
  popups.set(id, notice.id)
}
