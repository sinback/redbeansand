import { test, eq, ok, run } from "./harness"
import {
  DEFAULT_SETTINGS,
  withTheme,
  calendarRowKey,
  calendarRows,
  filterHidden,
  parseSettings,
  serializeSettings,
  withCalendarHidden,
  withNotifyAllCalendars,
  withTimerView,
} from "../lib/settings"

test("missing or empty file gives defaults without a warning", () => {
  for (const text of [null, "", "  \n"]) {
    const r = parseSettings(text)
    eq(r.settings, DEFAULT_SETTINGS)
    eq(r.warning, undefined)
  }
})

test("corrupt JSON gives defaults with a warning", () => {
  const r = parseSettings("{ calendar: ")
  eq(r.settings, DEFAULT_SETTINGS)
  ok(r.warning?.includes("not valid JSON"))
})

test("non-object JSON gives defaults with a warning", () => {
  for (const text of ["[]", "42", '"hi"', "null"]) {
    const r = parseSettings(text)
    eq(r.settings, DEFAULT_SETTINGS, text)
    ok(r.warning, `warning for ${text}`)
  }
})

test("missing sections fall back to defaults", () => {
  eq(parseSettings("{}").settings, DEFAULT_SETTINGS)
  eq(parseSettings('{"calendar": {}}').settings, DEFAULT_SETTINGS)
})

test("hidden list is kept, sorted and de-duplicated; junk entries dropped with a warning", () => {
  const r = parseSettings('{"calendar": {"hidden": ["Work", 3, "Birthdays", "Work", null]}}')
  eq(r.settings.calendar.hidden, ["Birthdays", "Work"])
  ok(r.warning)
})

test("hidden that isn't an array gives defaults with a warning", () => {
  const r = parseSettings('{"calendar": {"hidden": "Work"}}')
  eq(r.settings, DEFAULT_SETTINGS)
  ok(r.warning)
})

test("a bad value in one section doesn't reset the others", () => {
  const r = parseSettings('{"calendar": {"hidden": "Work"}, "notifications": {"allCalendars": true}}')
  eq(r.settings.calendar.hidden, [])
  eq(r.settings.notifications.allCalendars, true)
  ok(r.warning)
})

test("notifications.allCalendars: parsed, defaulted, and validated", () => {
  eq(parseSettings('{"notifications": {"allCalendars": true}}').settings.notifications.allCalendars, true)
  eq(parseSettings('{"calendar": {"hidden": []}}').settings.notifications.allCalendars, false)
  const r = parseSettings('{"notifications": {"allCalendars": "yes"}}')
  eq(r.settings.notifications.allCalendars, false)
  ok(r.warning?.includes("allCalendars"))
})

test("withNotifyAllCalendars toggles and returns the same object when unchanged", () => {
  const on = withNotifyAllCalendars(DEFAULT_SETTINGS, true)
  eq(on.notifications.allCalendars, true)
  ok(withNotifyAllCalendars(on, true) === on)
  eq(DEFAULT_SETTINGS.notifications.allCalendars, false)
})

test("serialize/parse round-trips", () => {
  const s = { appearance: { theme: "crt" as const }, calendar: { hidden: ["Birthdays", "Holidays in United States"] }, notifications: { allCalendars: true }, timers: { view: "dial" as const } }
  eq(parseSettings(serializeSettings(s)), { settings: s })
})

test("withCalendarHidden hides and shows", () => {
  let s = withCalendarHidden(DEFAULT_SETTINGS, "Work", true)
  s = withCalendarHidden(s, "Birthdays", true)
  eq(s.calendar.hidden, ["Birthdays", "Work"])
  s = withCalendarHidden(s, "Work", false)
  eq(s.calendar.hidden, ["Birthdays"])
})

test("withCalendarHidden returns the same object when nothing changes", () => {
  const s = withCalendarHidden(DEFAULT_SETTINGS, "Work", true)
  ok(withCalendarHidden(s, "Work", true) === s)
  ok(withCalendarHidden(s, "Other", false) === s)
})

test("withCalendarHidden doesn't mutate its input", () => {
  const s = withCalendarHidden(DEFAULT_SETTINGS, "Work", true)
  withCalendarHidden(s, "Birthdays", true)
  eq(s.calendar.hidden, ["Work"])
  eq(DEFAULT_SETTINGS.calendar.hidden, [])
})

test("filterHidden drops hidden calendars' items", () => {
  const items = [
    { calendar: "Work", id: 1 },
    { calendar: "Personal", id: 2 },
    { calendar: "Birthdays", id: 3 },
  ]
  eq(filterHidden(items, ["Work", "Birthdays"]).map((i) => i.id), [2])
  ok(filterHidden(items, []) === items)
})

test("calendarRows: known calendars sorted, then stale hidden ones", () => {
  eq(calendarRows(["Personal", "Art", "Partiful"], ["Partiful", "Old Calendar"]), [
    { name: "Art", missing: false },
    { name: "Partiful", missing: false },
    { name: "Personal", missing: false },
    { name: "Old Calendar", missing: true },
  ])
})

test("calendarRows: before khal's list loads, hidden calendars show as missing", () => {
  eq(calendarRows([], ["Partiful"]), [{ name: "Partiful", missing: true }])
})

test("calendarRowKey changes when a calendar goes from missing to known", () => {
  const [before] = calendarRows([], ["Partiful"])
  const [after] = calendarRows(["Partiful"], ["Partiful"])
  ok(calendarRowKey(before) !== calendarRowKey(after))
})

test("calendarRowKey is stable when a known calendar is hidden or shown", () => {
  const [shown] = calendarRows(["Partiful"], [])
  const [hidden] = calendarRows(["Partiful"], ["Partiful"])
  eq(calendarRowKey(shown), calendarRowKey(hidden))
})

test("appearance.theme: parsed, defaulted, and validated", () => {
  eq(parseSettings('{"appearance": {"theme": "crt"}}').settings.appearance.theme, "crt")
  const bad = parseSettings('{"appearance": {"theme": "vaporwave"}}')
  eq(bad.settings.appearance.theme, DEFAULT_SETTINGS.appearance.theme)
  ok(bad.warning !== undefined)
  ok(withTheme(DEFAULT_SETTINGS, DEFAULT_SETTINGS.appearance.theme) === DEFAULT_SETTINGS)
  eq(withTheme(DEFAULT_SETTINGS, "classic").appearance.theme, "classic")
})

test("timers.view: parsed, defaulted, and validated", () => {
  eq(parseSettings('{"timers": {"view": "dial"}}').settings.timers.view, "dial")
  const bad = parseSettings('{"timers": {"view": "jar"}}')
  eq(bad.settings.timers.view, "digits")
  ok(bad.warning?.includes("timers.view"))
  ok(withTimerView(DEFAULT_SETTINGS, "digits") === DEFAULT_SETTINGS)
  eq(withTimerView(DEFAULT_SETTINGS, "dial").timers.view, "dial")
})

await run()
