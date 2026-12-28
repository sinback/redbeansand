import { test, ok, eq, throws, run } from "./harness"
import { endUnixExclusive, parseKhalOutput, isTransientError } from "../lib/khal"
import GLib from "gi://GLib"

type Raw = Partial<Record<string, unknown>>

/** One event as `khal list --json ...` prints it (ISO locale). */
function raw(fields: Raw): Record<string, unknown> {
  return {
    uid: "uid",
    title: "Event",
    calendar: "Personal",
    "calendar-color": "#c0392b",
    location: "",
    "all-day": "False",
    "start-long": "2026-12-26 18:00",
    "end-long": "2026-12-26 19:00",
    "repeat-pattern": "",
    "alarms-list": [],
    ...fields,
  }
}

/** khal prints one JSON array per day that has events. */
function output(...days: Raw[][]): string {
  return days.map((d) => JSON.stringify(d.map(raw))).join("\n") + "\n"
}

test("parses a timed event", () => {
  const [ev] = parseKhalOutput(output([{ uid: "a", title: "Soup", location: "Kitchen" }]))
  eq(ev.title, "Soup")
  eq(ev.location, "Kitchen")
  eq(ev.allDay, false)
  eq(ev.recurring, false)
  eq(ev.start.format("%Y-%m-%d %H:%M"), "2026-12-26 18:00")
  eq(ev.end.format("%Y-%m-%d %H:%M"), "2026-12-26 19:00")
  eq(ev.days, ["2026-12-26"])
})

test("ignores non-JSON lines and empty days", () => {
  eq(parseKhalOutput("[]\n[]\nsome warning\n\n").length, 0)
})

test("multi-day all-day event repeated per day is de-duplicated; end is inclusive", () => {
  const trip = {
    uid: "trip",
    "all-day": "True",
    "start-long": "2026-12-31",
    "end-long": "2027-01-02",
  }
  const evs = parseKhalOutput(output([trip], [trip], [trip]))
  eq(evs.length, 1)
  eq(evs[0].days, ["2026-12-31", "2027-01-01", "2027-01-02"])
})

test("recurring instances with the same uid but different starts are kept", () => {
  const evs = parseKhalOutput(
    output(
      [{ uid: "standup", "start-long": "2026-12-28 09:30", "end-long": "2026-12-28 09:45", "repeat-pattern": "FREQ=DAILY" }],
      [{ uid: "standup", "start-long": "2026-12-29 09:30", "end-long": "2026-12-29 09:45", "repeat-pattern": "FREQ=DAILY" }],
    ),
  )
  eq(evs.length, 2)
  eq(evs.map((e) => e.recurring), [true, true])
})

test("timed event ending exactly at midnight doesn't touch the next day", () => {
  const [ev] = parseKhalOutput(output([{ "start-long": "2026-12-26 20:00", "end-long": "2026-12-27 00:00" }]))
  eq(ev.days, ["2026-12-26"])
})

test("timed event crossing midnight touches both days", () => {
  const [ev] = parseKhalOutput(output([{ "start-long": "2026-12-26 22:00", "end-long": "2027-01-01 02:00" }]))
  eq(ev.days, ["2026-12-26", "2026-12-27", "2026-12-28", "2026-12-29", "2026-12-30", "2026-12-31", "2027-01-01"])
})

test("sorted: all-day first, then by start time", () => {
  const evs = parseKhalOutput(
    output([
      { uid: "late", "start-long": "2026-12-26 20:00", "end-long": "2026-12-26 21:00" },
      { uid: "early", "start-long": "2026-12-26 08:00", "end-long": "2026-12-26 09:00" },
      { uid: "allday", "all-day": "True", "start-long": "2026-12-26", "end-long": "2026-12-26" },
    ]),
  )
  eq(evs.map((e) => e.uid), ["allday", "early", "late"])
})

test("non-ISO dates fail loudly with a hint", async () => {
  await throws(
    () => parseKhalOutput(output([{ "start-long": "26.12.2026 18:00", "end-long": "26.12.2026 19:00" }])),
    /ISO/,
  )
})

test("endUnixExclusive: all-day ends at the next midnight, timed ends as-is", () => {
  const [allDay] = parseKhalOutput(output([{ "all-day": "True", "start-long": "2026-12-26", "end-long": "2026-12-26" }]))
  eq(endUnixExclusive(allDay), GLib.DateTime.new_local(2026, 12, 27, 0, 0, 0).to_unix())
  const [timed] = parseKhalOutput(output([{ "start-long": "2026-12-26 18:00", "end-long": "2026-12-26 19:30" }]))
  eq(endUnixExclusive(timed), GLib.DateTime.new_local(2026, 12, 26, 19, 30, 0).to_unix())
})

test("alarms-list is parsed; junk entries and a missing field are tolerated", () => {
  const [ev] = parseKhalOutput(
    output([
      {
        "alarms-list": [
          { delta: -600.0, description: "heads up", "delta-formatted": "-10m" },
          { delta: 0.0, description: "at start", "delta-formatted": "" },
          { nope: true },
          "junk",
        ],
      },
    ]),
  )
  eq(ev.alarms, [
    { offset: -600, description: "heads up" },
    { offset: 0, description: "at start" },
  ])
  const [none] = parseKhalOutput(output([{ "alarms-list": undefined }]))
  eq(none.alarms, [])
})

test("isTransientError: cache contention only", () => {
  ok(isTransientError(new Error("sqlite3.OperationalError: database is locked")))
  ok(isTransientError("sqlite3.IntegrityError: UNIQUE constraint failed: calendars.calendar"))
  ok(!isTransientError(new Error("critical: Cannot read config file")))
})

await run()
