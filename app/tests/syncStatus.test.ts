import { test, eq, ok, run } from "./harness"
import {
  friendlySyncError,
  lastVdirsyncerError,
  parseShow,
  relativeTime,
  syncInfoFromShow,
  syncTooltip,
} from "../lib/syncStatus"

test("parses systemctl show output", () => {
  const f = parseShow("ActiveState=inactive\nResult=success\nExecMainExitTimestamp=@1798342518\n")
  eq(syncInfoFromShow(f), { active: false, result: "success", lastExit: 1798342518 })
})

test("never-run unit has no exit timestamp; running unit is active", () => {
  eq(syncInfoFromShow(parseShow("ActiveState=inactive\nResult=success\nExecMainExitTimestamp=\n")).lastExit, null)
  ok(syncInfoFromShow(parseShow("ActiveState=active\nResult=success\nExecMainExitTimestamp=")).active)
  ok(syncInfoFromShow(parseShow("ActiveState=activating")).active)
})

test("finds the last vdirsyncer error line in the journal", () => {
  const journal = [
    "Syncing google_calendar/Personal",
    "error: first problem",
    "Copying (uploading) item x",
    "critical: second problem",
    "vdirsyncer.service: Main process exited, code=exited, status=1/FAILURE",
  ].join("\n")
  eq(lastVdirsyncerError(journal), "critical: second problem")
  eq(lastVdirsyncerError("Syncing x\nCopying y"), null)
})

test("friendly messages for known failures", () => {
  ok(friendlySyncError("error: (invalid_grant) Token has been expired or revoked.").includes("sign-in expired"))
  ok(
    friendlySyncError("Job for vdirsyncer.service failed because start of the service was attempted too often.")
      .includes("try again"),
  )
  ok(friendlySyncError("error: Cannot connect to host www.googleapis.com:443").includes("offline"))
})

test("unknown failures show the error line without its prefix, truncated", () => {
  eq(friendlySyncError("Syncing a\nerror: Unknown error occurred for x"), "Unknown error occurred for x")
  const long = friendlySyncError("error: " + "x".repeat(300))
  eq(long.length, 158)
  ok(long.endsWith("…"))
  eq(friendlySyncError(""), "Sync failed.")
})

test("relative times", () => {
  eq([10, 50, 60 * 5, 60 * 90, 3600 * 30, 86400 * 3].map(relativeTime), [
    "just now",
    "1 min ago",
    "5 min ago",
    "2 h ago",
    "yesterday",
    "3 days ago",
  ])
})

test("tooltip: syncing, failed, never, and last-synced states", () => {
  const now = 1_000_000
  const info = { active: false, result: "success", lastExit: now - 300 }
  eq(syncTooltip({ syncing: true, info, error: null }, now), "Syncing with Google Calendar…")
  eq(syncTooltip({ syncing: false, info: { ...info, active: true }, error: null }, now), "Syncing with Google Calendar…")
  eq(
    syncTooltip({ syncing: false, info, error: "Couldn't reach Google (offline?)." }, now),
    "Sync with Google Calendar now\nLast sync failed: Couldn't reach Google (offline?).",
  )
  eq(
    syncTooltip({ syncing: false, info: { ...info, lastExit: null }, error: null }, now),
    "Sync with Google Calendar now\nNot synced yet this boot",
  )
  eq(
    syncTooltip({ syncing: false, info, error: null }, now),
    "Sync with Google Calendar now\nLast synced 5 min ago (syncs every ~15 min)",
  )
})

await run()
