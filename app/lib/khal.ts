import GLib from "gi://GLib"
import { execAsync } from "ags/process"
import { retry } from "./retry"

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
  /** VALARMs relative to the start (khal only supports start-relative triggers). */
  alarms: Alarm[]
}

export interface Alarm {
  /** Seconds relative to the event start; negative = before (e.g. -600 = 10 min before). */
  offset: number
  description: string
}

export const FIELDS = [
  "uid",
  "title",
  "calendar",
  "calendar-color",
  "location",
  "all-day",
  "start-long",
  "end-long",
  "repeat-pattern",
  "alarms-list",
] as const

type RawEvent = Record<Exclude<(typeof FIELDS)[number], "alarms-list">, string> & {
  "alarms-list"?: unknown
}

function parseAlarms(raw: unknown): Alarm[] {
  if (!Array.isArray(raw)) return []
  return raw.flatMap((a) =>
    a && typeof a === "object" && typeof a.delta === "number"
      ? [{ offset: a.delta, description: typeof a.description === "string" ? a.description : "" }]
      : [],
  )
}

/** For testing against a fixture: RBS_KHAL_CONFIG=/path/to/khal.conf */
const KHAL_CONFIG = GLib.getenv("RBS_KHAL_CONFIG")

export function dayKey(dt: GLib.DateTime): string {
  return dt.format("%Y-%m-%d")!
}

export function startOfDay(dt: GLib.DateTime): GLib.DateTime {
  return GLib.DateTime.new_local(dt.get_year(), dt.get_month(), dt.get_day_of_month(), 0, 0, 0)
}

/** Start as unix seconds. */
export function startUnix(ev: CalEvent): number {
  return ev.start.to_unix()
}

/**
 * End as unix seconds, exclusive. khal reports an all-day event's end as its
 * last day (inclusive, at 00:00), so add a day for those.
 */
export function endUnixExclusive(ev: CalEvent): number {
  return ev.allDay ? startOfDay(ev.end).add_days(1)!.to_unix() : ev.end.to_unix()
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
    alarms: parseAlarms(raw["alarms-list"]),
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

/**
 * Failures that go away on a retry: the cache is locked by another khal, or
 * two khals raced to add the same calendar to a brand new cache.
 */
export function isTransientError(e: unknown): boolean {
  const text = String(e instanceof Error ? e.message : e)
  return text.includes("database is locked") || text.includes("UNIQUE constraint failed: calendars.calendar")
}

/**
 * Run khal, retrying with exponential backoff while its SQLite cache is locked
 * by another khal process (e.g. one in a terminal, or one re-indexing after a
 * big sync). khal itself waits 5 s for the lock before failing; the backoff
 * (250 ms doubling, capped at 8 s, 5 retries) is on top of that.
 */
async function khal(...args: string[]): Promise<string> {
  return retry(() => execAsync(khalArgv(...args)), {
    retries: 5,
    baseMs: 250,
    maxMs: 8000,
    shouldRetry: isTransientError,
    onRetry: (_e, attempt, delay) =>
      console.warn(`khal: cache busy, retry ${attempt + 1}/5 in ${delay} ms`),
  })
}

/** Names of the calendars khal knows about. */
export async function listCalendars(): Promise<string[]> {
  const out = await khal("printcalendars")
  return out.split("\n").filter((l) => l.trim() !== "")
}

/**
 * Parse `khal list --json ...` output (one JSON array per day with events).
 * Multi-day events repeat on each day they touch, so results are de-duplicated
 * by (uid, start) and sorted: all-day first, then by start time.
 */
export function parseKhalOutput(out: string): CalEvent[] {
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

/** Events overlapping [from, from + days). */
export async function listEvents(from: GLib.DateTime, days: number): Promise<CalEvent[]> {
  return parseKhalOutput(
    await khal("list", ...FIELDS.flatMap((f) => ["--json", f]), dayKey(from), `${days}d`),
  )
}
