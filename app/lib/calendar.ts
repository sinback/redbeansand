import GLib from "gi://GLib"
import Gio from "gi://Gio"
import { createComputed, createState } from "ags"
import { nowLocal } from "./time"
import { dayKey, listCalendars, listEvents, startOfDay, type CalEvent } from "./khal"
import { filterHidden } from "./settings"
import { settings } from "./settingsStore"

/**
 * Calendar state shared by the widgets: the events around the month being
 * viewed (all of them, plus `visibleEvents` with hidden calendars filtered
 * out), the calendars khal knows about, and load/error status.
 *
 * Refreshes when the viewed month changes, when files under the calendar dir
 * change (vdirsyncer just synced), every few minutes as a fallback, and on
 * demand via refresh().
 */

/** Where vdirsyncer writes vdirs. For testing: RBS_CALENDAR_DIR=/path */
const CALENDAR_DIR =
  GLib.getenv("RBS_CALENDAR_DIR") ?? `${GLib.get_user_data_dir()}/calendars`

const FALLBACK_REFRESH_SECONDS = 5 * 60
const CHANGE_DEBOUNCE_MS = 1500

export const [events, setEvents] = createState<CalEvent[]>([])
export const [error, setError] = createState<string | null>(null)
export const [loaded, setLoaded] = createState(false)
/** True when khal has no calendars at all (e.g. before the first vdirsyncer sync). */
export const [noCalendars, setNoCalendars] = createState(false)

/** Events minus calendars hidden in settings. What the widgets should show. */
export const visibleEvents = createComputed(() =>
  filterHidden(events(), settings().calendar.hidden),
)

/**
 * Events from yesterday through a week ahead, independent of the month being
 * viewed. Feeds "Up next" on the clock and desktop notifications (yesterday
 * so alarms that came due around midnight while asleep are still known).
 */
export const [upcoming, setUpcoming] = createState<CalEvent[]>([])
export const visibleUpcoming = createComputed(() =>
  filterHidden(upcoming(), settings().calendar.hidden),
)
const UPCOMING_BACK_DAYS = 1
const UPCOMING_DAYS = 7

/** Calendar names from `khal printcalendars`, refreshed by reloadCalendars(). */
export const [calendars, setCalendars] = createState<string[]>([])

/**
 * Calendar name -> color, collected from every event seen this session.
 * khal's printcalendars doesn't report colors, so calendars with no events
 * fetched yet have no entry.
 */
export const [calendarColors, setCalendarColors] = createState<Record<string, string>>({})

function rememberColors(evs: CalEvent[]) {
  const current = calendarColors.peek()
  let next: Record<string, string> | null = null
  for (const e of evs) {
    if (e.color && current[e.calendar] !== e.color) {
      next ??= { ...current }
      next[e.calendar] = e.color
    }
  }
  if (next) setCalendarColors(next)
}

export async function reloadCalendars() {
  try {
    setCalendars(await listCalendars())
  } catch (e) {
    console.error(`khal printcalendars: ${e instanceof Error ? e.message : e}`)
  }
}

/** The month being viewed (month is 1-12, like GLib). */
let view = { year: 0, month: 0 }

// Single-flight: at most one khal run at a time. khal serializes on its
// SQLite cache anyway, and during a big vdirsyncer sync the file monitor
// fires constantly, so concurrent runs would just pile up on the lock.
let inFlight = false
let pending = false

/**
 * Fetch the viewed month plus a week of padding before it and two weeks
 * after, so marks for adjacent-month days and a 7-day agenda starting on any
 * day of the month are covered.
 *
 * Calls made while a fetch is running coalesce into one follow-up fetch,
 * which also picks up a month change that happened in the meantime.
 */
export async function refresh() {
  if (!view.year) return
  if (inFlight) {
    pending = true
    return
  }
  inFlight = true
  try {
    do {
      pending = false
      await fetchViewed()
    } while (pending)
  } finally {
    inFlight = false
  }
}

async function fetchViewed() {
  const { year, month } = view
  const first = GLib.DateTime.new_local(year, month, 1, 0, 0, 0)
  const from = first.add_days(-7)!
  const daysInMonth = GLib.Date.get_days_in_month(month as GLib.DateMonth, year)
  const days = 7 + daysInMonth + 14
  try {
    const evs = await listEvents(from, days)
    // Reuse the month's events for "upcoming" when they cover it (the usual
    // case: viewing the current month); otherwise one small extra khal call.
    const today = startOfDay(nowLocal())
    const upFrom = today.add_days(-UPCOMING_BACK_DAYS)!
    const upTo = today.add_days(UPCOMING_DAYS)!
    const covered =
      upFrom.to_unix() >= from.to_unix() && upTo.to_unix() < from.add_days(days)!.to_unix()
    const soon = covered
      ? evs.filter((e) => e.days.some((d) => d >= dayKey(upFrom) && d <= dayKey(upTo)))
      : await listEvents(upFrom, UPCOMING_BACK_DAYS + UPCOMING_DAYS + 1)
    // An empty result is ambiguous; only then pay for a second khal call.
    const none = evs.length === 0 && (await listCalendars()).length === 0
    rememberColors(evs)
    setEvents(evs)
    setUpcoming(soon)
    setNoCalendars(none)
    setError(null)
  } catch (e) {
    const msg = e instanceof Error ? e.message : String(e)
    console.error(`khal: ${msg}`)
    setError(msg.trim().split("\n").pop() ?? msg)
  } finally {
    setLoaded(true)
  }
}

export function setViewedMonth(year: number, month: number) {
  if (view.year === year && view.month === month) return
  view = { year, month }
  void refresh()
}

/** Events touching the given day, in display order. */
export function eventsOn(all: CalEvent[], day: GLib.DateTime): CalEvent[] {
  const key = startOfDay(day).format("%Y-%m-%d")!
  return all.filter((e) => e.days.includes(key))
}

// --- change detection ------------------------------------------------------

let debounce = 0
function scheduleRefresh() {
  if (debounce) GLib.source_remove(debounce)
  debounce = GLib.timeout_add(GLib.PRIORITY_DEFAULT, CHANGE_DEBOUNCE_MS, () => {
    debounce = 0
    void refresh()
    return GLib.SOURCE_REMOVE
  })
}

// Keep references so the monitors aren't garbage collected.
const monitors = new Map<string, Gio.FileMonitor>()

/**
 * Watch CALENDAR_DIR up to two levels deep: <dir>/<account>/<collection>/*.ics.
 * GFileMonitor isn't recursive, so newly created subdirectories get watched
 * as they appear.
 */
function watch(path: string, depth: number) {
  if (monitors.has(path) || depth < 0) return
  const dir = Gio.File.new_for_path(path)
  if (dir.query_file_type(Gio.FileQueryInfoFlags.NONE, null) !== Gio.FileType.DIRECTORY) return

  const monitor = dir.monitor_directory(Gio.FileMonitorFlags.WATCH_MOVES, null)
  monitor.connect("changed", (_m, file, _other, event) => {
    if (event === Gio.FileMonitorEvent.CREATED || event === Gio.FileMonitorEvent.MOVED_IN) {
      watch(file.get_path()!, depth - 1)
    }
    scheduleRefresh()
  })
  monitors.set(path, monitor)

  const children = dir.enumerate_children("standard::name,standard::type", Gio.FileQueryInfoFlags.NONE, null)
  for (let info = children.next_file(null); info; info = children.next_file(null)) {
    if (info.get_file_type() === Gio.FileType.DIRECTORY) {
      watch(`${path}/${info.get_name()}`, depth - 1)
    }
  }
}

export function startWatching() {
  void reloadCalendars()
  GLib.mkdir_with_parents(CALENDAR_DIR, 0o755)
  watch(CALENDAR_DIR, 2)
  GLib.timeout_add_seconds(GLib.PRIORITY_DEFAULT, FALLBACK_REFRESH_SECONDS, () => {
    void refresh()
    return GLib.SOURCE_CONTINUE
  })
}
