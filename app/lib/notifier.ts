import { createComputed } from "ags"
import { now } from "./clock"
import { visibleUpcoming } from "./calendar"
import { startUnix } from "./khal"
import { settings } from "./settingsStore"
import { formatTime } from "./time"
import { notify } from "./notify"
import { alarmInstances, dueAlarms, notificationBody, shouldNotify, staleSummary } from "./alarms"

/**
 * Notifications for VALARMs, through lib/notify.ts (a dunst popup and the
 * list on the timer card).
 *
 * Runs on the shared wall-clock tick (lib/clock.ts): each second, alarms whose
 * trigger time fell since the previous tick fire. After a suspend, the first
 * tick spans the whole sleep, so anything that came due meanwhile fires then
 * (see lib/alarms.ts for "missed" and summary rules). Alarms that came due
 * while the app wasn't running don't fire on startup.
 */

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
      notify(alarm.title, notificationBody(alarm, t, missed, formatTime))
    }
    if (plan.stale.length) {
      const { summary, body } = staleSummary(plan.stale)
      notify(summary, body)
    }
  })
}
