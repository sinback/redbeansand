import { test, eq, ok, run } from "./harness"
import { parseFrozenTime } from "../lib/time"
import {
  addNotice,
  noticeTime,
  parseNotices,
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

test("noticeTime: today, the past week, older", () => {
  const now = parseFrozenTime("2026-03-10T12:00:00") // a Tuesday
  eq(noticeTime(parseFrozenTime("2026-03-10T09:05:00"), now), "09:05")
  eq(noticeTime(parseFrozenTime("2026-03-09T23:59:00"), now), "Mon 23:59")
  eq(noticeTime(parseFrozenTime("2026-03-04T00:00:00"), now), "Wed 00:00")
  eq(noticeTime(parseFrozenTime("2026-03-03T23:59:00"), now), "Mar 3") // also a Tuesday
  eq(noticeTime(parseFrozenTime("2025-03-10T12:00:00"), now), "Mar 10")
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
