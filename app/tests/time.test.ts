import { nowLocal, parseFrozenTime, timeFrozen, unixNow } from "../lib/time"
import { eq, ok, run, test, throws } from "./harness"
import GLib from "gi://GLib"

test("parses a frozen time as local time", () => {
  const t = GLib.DateTime.new_from_unix_local(parseFrozenTime("2026-03-10T12:47:35"))!
  eq(t.format("%Y-%m-%dT%H:%M:%S"), "2026-03-10T12:47:35")
})

test("rejects malformed and impossible times", async () => {
  await throws(() => parseFrozenTime("12:47"), /RBS_FREEZE_TIME/)
  await throws(() => parseFrozenTime("2026-02-30T12:00:00"), /RBS_FREEZE_TIME/)
})

test("follows the real clock when not frozen", () => {
  ok(!timeFrozen)
  ok(Math.abs(unixNow() - GLib.get_real_time() / 1_000_000) < 2)
  ok(Math.abs(nowLocal().to_unix() - unixNow()) < 2)
})

await run()
