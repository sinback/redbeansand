import { test, eq, run } from "./harness"
import { eventTiming, formatDuration, nextEvent, SOON_HOURS } from "../lib/relative"

const MIN = 60
const H = 3600

test("formatDuration", () => {
  eq(
    [0, 59, 60, 61, 25 * MIN, 59 * MIN + 1, H, H + 10 * MIN, 2 * H + 59 * MIN, 3 * H, 3 * H + 40 * MIN, 26 * H, 47 * H, 48 * H, 65 * H].map(
      formatDuration,
    ),
    ["<1 min", "<1 min", "1 min", "2 min", "25 min", "1 h", "1 h", "1 h 10 min", "2 h 59 min", "3 h", "4 h", "26 h", "47 h", "2 days", "3 days"],
  )
})

test("upcoming within the window says 'in …'", () => {
  const now = 1_000_000
  eq(eventTiming(now + 25 * MIN, now + H, now, false), { state: "soon", label: "in 25 min" })
  eq(eventTiming(now + 30, now + H, now, false), { state: "soon", label: "in <1 min" })
  eq(eventTiming(now + SOON_HOURS * H, now + SOON_HOURS * H + H, now, false).state, "soon")
})

test("beyond the window has no label", () => {
  const now = 1_000_000
  eq(eventTiming(now + SOON_HOURS * H + 1, now + 20 * H, now, false), { state: "later", label: null })
})

test("ongoing shows time left; starting exactly now counts as ongoing", () => {
  const now = 1_000_000
  eq(eventTiming(now - 10 * MIN, now + 20 * MIN, now, false), { state: "ongoing", label: "now · 20 min left" })
  eq(eventTiming(now, now + H, now, false).state, "ongoing")
})

test("ended events are past, including ending exactly now", () => {
  const now = 1_000_000
  eq(eventTiming(now - H, now - 1, now, false), { state: "past", label: null })
  eq(eventTiming(now - H, now, now, false).state, "past")
})

test("all-day events never get a relative label", () => {
  const now = 1_000_000
  eq(eventTiming(now - H, now + 20 * H, now, true), { state: "later", label: null })
  eq(eventTiming(now - 30 * H, now - H, now, true), { state: "past", label: null })
})

test("nextEvent prefers the most recently started ongoing event", () => {
  const now = 1_000_000
  const evs = [
    { id: "allday", start: now - H, end: now + 20 * H, allDay: true },
    { id: "long", start: now - 2 * H, end: now + 2 * H, allDay: false },
    { id: "recent", start: now - 10 * MIN, end: now + 20 * MIN, allDay: false },
    { id: "soon", start: now + 5 * MIN, end: now + H, allDay: false },
  ]
  eq(nextEvent(evs, now)?.id, "recent")
})

test("nextEvent falls back to the soonest upcoming timed event", () => {
  const now = 1_000_000
  const evs = [
    { id: "past", start: now - 2 * H, end: now - H, allDay: false },
    { id: "later", start: now + 3 * H, end: now + 4 * H, allDay: false },
    { id: "sooner", start: now + H, end: now + 2 * H, allDay: false },
    { id: "allday", start: now + 10, end: now + 20 * H, allDay: true },
  ]
  eq(nextEvent(evs, now)?.id, "sooner")
  eq(nextEvent([evs[0], evs[3]], now), null)
})

await run()
