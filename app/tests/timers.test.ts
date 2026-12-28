import { test, eq, ok, run } from "./harness"
import {
  advance,
  createTimer,
  dialReading,
  roughTimeLeft,
  formatCountdown,
  formatLength,
  parseDuration,
  parseSequence,
  parseTimers,
  pause,
  pomodoroSteps,
  restart,
  resume,
  secondsLeft,
  serializeTimers,
  skip,
  timerNotification,
  MAX_STEP_SECONDS,
} from "../lib/timers"

const WORK = { name: "Work", seconds: 1500 }
const BREAK = { name: "Break", seconds: 300 }
const make = (...steps: { name: string; seconds: number }[]) => createTimer("t", steps, 1000)!

test("createTimer starts the first step and cleans steps", () => {
  const t = make({ name: "  ", seconds: 60.9 }, { name: "nothing", seconds: 0 })
  eq(t.steps, [{ name: "Timer", seconds: 60 }])
  eq(t.state, { kind: "running", endsAt: 1060 })
  eq(createTimer("t", [], 0), null)
})

test("secondsLeft never exceeds the step or goes below zero", () => {
  const t = make(WORK)
  eq(secondsLeft(t, 999), 1500) // a clock that hasn't ticked since the start
  eq(secondsLeft(t, 1100), 1400)
  eq(secondsLeft(t, 9999), 0)
})

test("pause keeps the time left; resume carries on from it", () => {
  const p = pause(make(WORK), 1100)
  eq(p.state, { kind: "paused", left: 1400 })
  eq(secondsLeft(p, 5000), 1400)
  eq(resume(p, 5000).state, { kind: "running", endsAt: 6400 })
  ok(pause(p, 2000) === p)
  const t = make(WORK)
  ok(resume(t, 2000) === t)
})

test("advance does nothing before the step ends", () => {
  const t = make(WORK)
  const r = advance(t, 2499)
  ok(r.timer === t)
  eq(r.events, [])
})

test("advance moves through a sequence and finishes", () => {
  const first = advance(make(WORK, BREAK), 2500)
  eq(first.events, [{ timerId: "t", ended: WORK, next: BREAK, at: 2500 }])
  eq(first.timer.index, 1)
  eq(first.timer.state, { kind: "running", endsAt: 2800 })
  const second = advance(first.timer, 2800)
  eq(second.events, [{ timerId: "t", ended: BREAK, next: null, at: 2800 }])
  eq(second.timer.state, { kind: "done", at: 2800 })
  eq(advance(second.timer, 9999).events, [])
})

test("advance after a long sleep keeps the schedule", () => {
  const mid = advance(make(WORK, BREAK, WORK), 3000)
  eq(mid.timer.index, 2)
  eq(mid.timer.state, { kind: "running", endsAt: 4300 }) // not 3000 + 1500
  const all = advance(make(WORK, BREAK), 99999)
  eq(all.events.map((e) => e.at), [2500, 2800])
  eq(all.timer.state, { kind: "done", at: 2800 })
})

test("skip ends the step now; a paused timer stays paused", () => {
  eq(skip(make(WORK, BREAK), 1100).state, { kind: "running", endsAt: 1400 })
  eq(skip(pause(make(WORK, BREAK), 1100), 1200).state, { kind: "paused", left: 300 })
  eq(skip(make(WORK), 1100).state, { kind: "done", at: 1100 })
})

test("restart goes back to the first step", () => {
  const done = advance(make(WORK, BREAK), 99999).timer
  const again = restart(done, 100000)
  eq(again.index, 0)
  eq(again.state, { kind: "running", endsAt: 101500 })
})

test("parseDuration", () => {
  const cases: [string, number | null][] = [
    ["25", 1500], ["1.5", 90], ["90s", 90], ["25m", 1500], ["25 min", 1500],
    ["1h", 3600], ["1h30m", 5400], ["1h 30", 5400], ["4:30", 270], ["1:00:00", 3600],
    ["", null], ["0", null], ["soon", null], ["4:75", null], ["25h", null], ["-5", null],
  ]
  for (const [text, want] of cases) eq(parseDuration(text), want, text)
  eq(parseDuration("24h"), MAX_STEP_SECONDS)
})

test("parseSequence", () => {
  eq(parseSequence("25m Work, 5 Break"), [WORK, BREAK])
  eq(parseSequence("1h 30m Slow beans"), [{ name: "Slow beans", seconds: 5400 }])
  eq(parseSequence("10"), [{ name: "Timer", seconds: 600 }])
  eq(parseSequence("Work"), null)
  eq(parseSequence("5 a, b"), null)
  eq(parseSequence(""), null)
})

test("pomodoro: four work blocks, three short breaks and a long one", () => {
  eq(pomodoroSteps().map((s) => s.seconds / 60), [25, 5, 25, 5, 25, 5, 25, 15])
  eq(pomodoroSteps(" Thesis ")[0].name, "Thesis")
})

test("formatting", () => {
  eq(formatCountdown(0), "00:00")
  eq(formatCountdown(1445), "24:05")
  eq(formatCountdown(3720), "1:02:00")
  eq(formatLength(1500), "25m")
  eq(formatLength(5400), "1h 30m")
  eq(formatLength(90), "1m 30s")
})

test("notification text, on time and late", () => {
  const e = { timerId: "t", ended: WORK, next: BREAK, at: 100 }
  eq(timerNotification(e, 101, String), { summary: "Work is over", body: "Next: Break (5m)" })
  eq(timerNotification({ ...e, next: null }, 1000, String), { summary: "Work is done", body: "Ended at 100" })
})

test("timers round-trip through the file format", () => {
  const all = [make(WORK, BREAK), pause(make(WORK), 1100)]
  eq(parseTimers(serializeTimers(all)), { timers: all })
})

test("parseTimers drops what it can't use", () => {
  eq(parseTimers(null), { timers: [] })
  for (const text of ["{", "[]", "null"]) {
    const r = parseTimers(text)
    eq(r.timers, [], text)
    ok(r.warning, text)
  }
  const good = make(WORK)
  const r = parseTimers(JSON.stringify({ timers: [good, { ...good, index: 5 }, { ...good, state: {} }, 3] }))
  eq(r.timers, [good])
  ok(r.warning)
})

test("dial: a full circle is an hour, longer timers add a dot per hour", () => {
  eq(dialReading(0), { fraction: 0, hours: 0 })
  eq(dialReading(25 * 60), { fraction: 25 / 60, hours: 0 })
  eq(dialReading(3600), { fraction: 1, hours: 0 })
  eq(dialReading(90 * 60), { fraction: 0.5, hours: 1 })
  eq(dialReading(2 * 3600), { fraction: 1, hours: 1 })
})

test("rough time left rounds up to whole minutes", () => {
  eq(roughTimeLeft(59), "under a minute left")
  eq(roughTimeLeft(61), "2 min left")
  eq(roughTimeLeft(3600), "1 h left")
  eq(roughTimeLeft(3900), "1 h 5 min left")
})

await run()
