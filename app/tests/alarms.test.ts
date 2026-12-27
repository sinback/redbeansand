import { test, eq, ok, run } from "./harness"
import {
  alarmInstances,
  dueAlarms,
  notificationBody,
  shouldNotify,
  staleSummary,
  type AlarmSource,
} from "../lib/alarms"

const MIN = 60
const H = 3600
const T0 = 1_800_000_000

function ev(fields: Partial<AlarmSource>): AlarmSource {
  return { uid: "u", title: "Soup", calendar: "redbeansand reminders", location: "", start: T0, alarms: [], ...fields }
}

/** Fixed "HH:MM" formatter so tests don't depend on the local timezone. */
const fmt = (unix: number) => `T${(unix - T0) / MIN}m`

test("alarmInstances: one instance per alarm per occurrence, sorted by trigger time", () => {
  const out = alarmInstances([
    ev({ uid: "a", start: T0 + H, alarms: [{ offset: -10 * MIN, description: "" }, { offset: 0, description: "" }] }),
    ev({ uid: "b", start: T0, alarms: [{ offset: -5 * MIN, description: "" }] }),
  ])
  eq(out.map((a) => [a.key, a.fireAt - T0]), [
    [`b@${T0}#-300`, -5 * MIN],
    [`a@${T0 + H}#-600`, 50 * MIN],
    [`a@${T0 + H}#0`, H],
  ])
})

test("alarmInstances: duplicate occurrences collapse; recurring occurrences don't", () => {
  const alarms = [{ offset: 0, description: "" }]
  eq(alarmInstances([ev({ alarms }), ev({ alarms })]).length, 1)
  eq(alarmInstances([ev({ alarms }), ev({ alarms, start: T0 + 86400 })]).length, 2)
})

test("shouldNotify: redbeansand calendars always, others only when enabled", () => {
  ok(shouldNotify("redbeansand reminders", false))
  ok(shouldNotify("redbeansand (local)", false))
  ok(!shouldNotify("Personal", false))
  ok(shouldNotify("Personal", true))
})

const alarmsAt = (...offsets: number[]) =>
  alarmInstances(offsets.map((o, i) => ev({ uid: `e${i}`, start: T0 + o, alarms: [{ offset: 0, description: "" }] })))

test("dueAlarms fires exactly the alarms in (lastCheck, now]", () => {
  const alarms = alarmsAt(-1, 0, 1, 2)
  const plan = dueAlarms(alarms, T0, T0 + 1)
  eq(plan.fire.map((f) => f.alarm.fireAt - T0), [1])
  eq(plan.fire[0].missed, false)
  eq(plan.stale, [])
})

test("consecutive checks never fire an alarm twice", () => {
  const alarms = alarmsAt(5, 10, 15)
  const fired: number[] = []
  let last = T0
  for (let t = T0 + 1; t <= T0 + 20; t++) {
    for (const f of dueAlarms(alarms, last, t).fire) fired.push(f.alarm.fireAt - T0)
    last = t
  }
  eq(fired, [5, 10, 15])
})

test("after a suspend, alarms that came due fire on wake, marked missed past the grace period", () => {
  const alarms = alarmsAt(10 * MIN, 59 * MIN)
  const plan = dueAlarms(alarms, T0, T0 + H) // asleep for an hour
  eq(plan.fire.map((f) => [f.alarm.fireAt - T0, f.missed]), [
    [10 * MIN, true],
    [59 * MIN, false], // 1 min late, within the 2 min grace
  ])
})

test("alarms missed by more than 6 h are summarized instead", () => {
  const alarms = alarmsAt(H, 10 * H)
  const plan = dueAlarms(alarms, T0, T0 + 12 * H) // asleep overnight
  eq(plan.stale.map((a) => a.fireAt - T0), [H])
  eq(plan.fire.map((f) => [f.alarm.fireAt - T0, f.missed]), [[10 * H, true]])
})

test("nothing fires if no time passed or the clock went backwards", () => {
  const alarms = alarmsAt(0)
  eq(dueAlarms(alarms, T0, T0).fire, [])
  eq(dueAlarms(alarms, T0 + 10, T0 - 10).fire, [])
})

test("alarms before the first check (e.g. before app start) never fire", () => {
  eq(dueAlarms(alarmsAt(-30 * MIN), T0, T0 + 1).fire, [])
})

test("notificationBody wording", () => {
  const [a] = alarmInstances([ev({ start: T0, alarms: [{ offset: -10 * MIN, description: "" }] })])
  eq(notificationBody(a, T0 - 10 * MIN, false, fmt), "in 10 min · T0m")
  eq(notificationBody(a, T0 - 30, false, fmt), "now · T0m")
  eq(notificationBody(a, T0 + 5 * MIN, false, fmt), "started 5 min ago · T0m")
  eq(notificationBody(a, T0 + H, true, fmt), "missed while away · was at T0m")
  const [withLoc] = alarmInstances([ev({ location: "Kitchen", alarms: [{ offset: 0, description: "" }] })])
  eq(notificationBody(withLoc, T0, false, fmt), "now · T0m · Kitchen")
})

test("staleSummary", () => {
  const stale = alarmInstances(
    ["A", "B", "C", "D", "E"].map((t, i) => ev({ uid: t, title: t, start: T0 + i, alarms: [{ offset: 0, description: "" }] })),
  )
  eq(staleSummary(stale.slice(0, 1)), { summary: "1 reminder missed while away", body: "A" })
  eq(staleSummary(stale), { summary: "5 reminders missed while away", body: "A, B, C, and 2 more" })
})

await run()
