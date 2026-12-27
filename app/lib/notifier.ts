import GLib from "gi://GLib"
import { createComputed } from "ags"
import { execAsync } from "ags/process"
import { now } from "./clock"
import { visibleUpcoming } from "./calendar"
import { startUnix } from "./khal"
import { settings } from "./settingsStore"
import { alarmInstances, dueAlarms, notificationBody, shouldNotify, staleSummary } from "./alarms"

/**
 * Desktop notifications for VALARMs, sent through the notification daemon
 * (dunst) with notify-send.
 *
 * Runs on the shared wall-clock tick (lib/clock.ts): each second, alarms whose
 * trigger time fell since the previous tick fire. After a suspend, the first
 * tick spans the whole sleep, so anything that came due meanwhile fires then
 * (see lib/alarms.ts for "missed" and summary rules). Alarms that came due
 * while the app wasn't running don't fire on startup.
 */

const ICON = `${SRC}/../assets/waybar-icon-44.png`

/** Alarms to watch: visible upcoming events in calendars that should notify. */
const watched = createComputed(() => {
  const all = settings().notifications.allCalendars
  return alarmInstances(
    visibleUpcoming()
      .filter((e) => e.alarms.length > 0 && shouldNotify(e.calendar, all))
      .map((e) => ({
        uid: e.uid,
        title: e.title,
        calendar: e.calendar,
        location: e.location,
        start: startUnix(e),
        alarms: e.alarms,
      })),
  )
})

function formatTime(unix: number): string {
  return GLib.DateTime.new_from_unix_local(unix)!.format("%H:%M")!
}

function send(summary: string, body: string) {
  execAsync(["notify-send", "-a", "redbeansand", "-i", ICON, summary, body]).catch((e) =>
    console.error(`notify-send failed: ${e}`),
  )
}

let started = false
export function startNotifier() {
  if (started) return
  started = true
  let lastCheck = now.peek()
  now.subscribe(() => {
    const t = now.peek()
    const plan = dueAlarms(watched.peek(), lastCheck, t)
    lastCheck = t
    for (const { alarm, missed } of plan.fire) {
      send(alarm.title, notificationBody(alarm, t, missed, formatTime))
    }
    if (plan.stale.length) {
      const { summary, body } = staleSummary(plan.stale)
      send(summary, body)
    }
  })
}
