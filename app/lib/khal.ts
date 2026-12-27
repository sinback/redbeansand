import GLib from "gi://GLib"
import { execAsync } from "ags/process"

/**
 * Thin client for `khal list --json`.
 *
 * khal is the source of truth for calendar data (vdirsyncer keeps its vdirs in
 * sync with Google). Using khal instead of parsing .ics ourselves gets us
 * recurrence expansion and timezone handling for free.
 *
 * Requires khal's [locale] dateformat/datetimeformat to be ISO
 * (%Y-%m-%d / %Y-%m-%d %H:%M): khal formats both its JSON output and its
 * date arguments with them.
 */

export interface CalEvent {
  uid: string
  title: string
  calendar: string
  /** Calendar color (e.g. "#c0392b"); empty if the calendar has none. */
  color: string
  location: string
  allDay: boolean
  recurring: boolean
  start: GLib.DateTime
  /** For all-day events this is the last day (inclusive), as khal reports it. */
  end: GLib.DateTime
  /** Day keys ("YYYY-MM-DD") this event touches. */
  days: string[]
}

const FIELDS = [
  "uid",
  "title",
  "calendar",
  "calendar-color",
  "location",
  "all-day",
  "start-long",
  "end-long",
  "repeat-pattern",
] as const

type RawEvent = Record<(typeof FIELDS)[number], string>

/** For testing against a fixture: RBS_KHAL_CONFIG=/path/to/khal.conf */
const KHAL_CONFIG = GLib.getenv("RBS_KHAL_CONFIG")

export function dayKey(dt: GLib.DateTime): string {
  return dt.format("%Y-%m-%d")!
}

export function startOfDay(dt: GLib.DateTime): GLib.DateTime {
  return GLib.DateTime.new_local(dt.get_year(), dt.get_month(), dt.get_day_of_month(), 0, 0, 0)
}

function parseKhalDate(s: string): GLib.DateTime | null {
  const m = /^(\d{4})-(\d{2})-(\d{2})(?: (\d{2}):(\d{2}))?$/.exec(s.trim())
  if (!m) return null
  const [, y, mo, d, h = "0", mi = "0"] = m
  return GLib.DateTime.new_local(+y, +mo, +d, +h, +mi, 0)
}

function coveredDays(start: GLib.DateTime, end: GLib.DateTime, allDay: boolean): string[] {
  let last = end
  // A timed event ending exactly at midnight doesn't touch the next day.
  if (!allDay && end.get_hour() === 0 && end.get_minute() === 0 && end.to_unix() > start.to_unix()) {
    last = end.add_seconds(-1)!
  }
  const stop = startOfDay(last).to_unix()
  const keys: string[] = []
  for (let d = startOfDay(start); d.to_unix() <= stop && keys.length < 366; d = d.add_days(1)!) {
    keys.push(dayKey(d))
  }
  return keys
}

function toEvent(raw: RawEvent): CalEvent {
  const allDay = raw["all-day"] === "True"
  const start = parseKhalDate(raw["start-long"])
  const end = parseKhalDate(raw["end-long"])
  if (!start || !end) {
    throw new Error(
      `can't parse khal date "${raw["start-long"]}" / "${raw["end-long"]}"; ` +
        "set khal's [locale] dateformat and datetimeformat to ISO",
    )
  }
  return {
    uid: raw.uid,
    title: raw.title,
    calendar: raw.calendar,
    color: raw["calendar-color"],
    location: raw.location,
    allDay,
    recurring: raw["repeat-pattern"] !== "",
    start,
    end,
    days: coveredDays(start, end, allDay),
  }
}

function khalArgv(...args: string[]): string[] {
  return [
    // Arch's /usr/bin/khal uses `#!/usr/bin/env python`; with pyenv on PATH that
    // resolves to a Python without khal installed. Force the system interpreter.
    "env",
    "PYENV_VERSION=system",
    "khal",
    ...(KHAL_CONFIG ? ["-c", KHAL_CONFIG] : []),
    ...args,
  ]
}

const LOCK_RETRIES = 3
const LOCK_RETRY_MS = 2000

function sleep(ms: number) {
  return new Promise<void>((resolve) =>
    GLib.timeout_add(GLib.PRIORITY_DEFAULT, ms, () => {
      resolve()
      return GLib.SOURCE_REMOVE
    }),
  )
}

/**
 * Run khal, retrying if its SQLite cache is locked by another khal process
 * (e.g. one in a terminal, or one re-indexing after a big sync). khal itself
 * only waits 5 s for the lock.
 */
async function khal(...args: string[]): Promise<string> {
  for (let attempt = 0; ; attempt++) {
    try {
      return await execAsync(khalArgv(...args))
    } catch (e) {
      const locked = String(e instanceof Error ? e.message : e).includes("database is locked")
      if (!locked || attempt >= LOCK_RETRIES) throw e
      console.warn(`khal: database locked, retrying (${attempt + 1}/${LOCK_RETRIES})`)
      await sleep(LOCK_RETRY_MS)
    }
  }
}

/** Names of the calendars khal knows about. */
export async function listCalendars(): Promise<string[]> {
  const out = await khal("printcalendars")
  return out.split("\n").filter((l) => l.trim() !== "")
}

/**
 * Events overlapping [from, from + days). khal prints one JSON array per day,
 * repeating multi-day events on each day, so results are de-duplicated by
 * (uid, start) and sorted (all-day first, then by start time).
 */
export async function listEvents(from: GLib.DateTime, days: number): Promise<CalEvent[]> {
  const out = await khal("list", ...FIELDS.flatMap((f) => ["--json", f]), dayKey(from), `${days}d`)
  const seen = new Map<string, CalEvent>()

  for (const line of out.split("\n")) {
    if (!line.startsWith("[")) continue
    for (const raw of JSON.parse(line) as RawEvent[]) {
      const ev = toEvent(raw)
      const key = `${ev.uid}@${ev.start.to_unix()}`
      if (!seen.has(key)) seen.set(key, ev)
    }
  }

  return [...seen.values()].sort(
    (a, b) => Number(b.allDay) - Number(a.allDay) || a.start.to_unix() - b.start.to_unix(),
  )
}
