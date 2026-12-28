import { test, eq, ok, run } from "./harness"
import { parseFrozenTime } from "../lib/time"
import {
  addNotice,
  noticeTime,
  parseNotices,
  popupBody,
  screenVisible,
  serializeNotices,
  MAX_NOTICES,
  type Notice,
} from "../lib/notices"

const RICE: Notice = { id: "a", title: "Rice is done", body: "", at: 1000, finishedTimer: "t" }
const WORK: Notice = { id: "b", title: "Work is over", body: "Next: Break (5m)", at: 1000 }

test("addNotice puts the newest first and drops the oldest", () => {
  eq(addNotice([RICE], WORK), [WORK, RICE])
  const full = Array.from({ length: MAX_NOTICES }, (_, i) => ({ ...WORK, id: String(i) }))
  const next = addNotice(full, RICE)
  eq(next.length, MAX_NOTICES)
  eq(next[0], RICE)
})

test("a popup shown late says when it was", () => {
  eq(popupBody(RICE, 1001, String), "")
  eq(popupBody(RICE, 2000, String), "At 1000")
  eq(popupBody(WORK, 1001, String), "Next: Break (5m)")
  eq(popupBody(WORK, 2000, String), "Next: Break (5m)\nAt 1000")
})

test("noticeTime: today, this week, older", () => {
  const now = parseFrozenTime("2026-03-10T12:00:00") // a Tuesday
  eq(noticeTime(parseFrozenTime("2026-03-10T09:05:00"), now), "09:05")
  eq(noticeTime(parseFrozenTime("2026-03-09T23:59:00"), now), "Mon 23:59")
  eq(noticeTime(parseFrozenTime("2026-03-01T10:00:00"), now), "Mar 1")
})

test("screenVisible: needs a real, lit monitor and no lock", () => {
  const on = JSON.stringify([{ name: "eDP-1", dpmsStatus: true }])
  const [locked, unlocked] = ['{"locked": true}', '{"locked": false}']
  ok(screenVisible(on, unlocked))
  ok(!screenVisible(on, locked))
  ok(!screenVisible(JSON.stringify([{ name: "eDP-1", dpmsStatus: false }]), unlocked))
  ok(!screenVisible(JSON.stringify([{ name: "FALLBACK", dpmsStatus: true }]), unlocked))
  ok(!screenVisible("[]", unlocked))
})

test("notices round-trip through the file format", () => {
  eq(parseNotices(serializeNotices([RICE, WORK])), { notices: [RICE, WORK] })
})

test("parseNotices drops what it can't use", () => {
  eq(parseNotices(null), { notices: [] })
  for (const text of ["{", "[]", "null"]) {
    const r = parseNotices(text)
    eq(r.notices, [], text)
    ok(r.warning, text)
  }
  const r = parseNotices(JSON.stringify({ notices: [RICE, { ...WORK, at: "noon" }, 3] }))
  eq(r.notices, [RICE])
  ok(r.warning)
})

await run()
