import GLib from "gi://GLib"
import { createComputed, createState } from "ags"
import { execAsync } from "ags/process"
import { refresh } from "./calendar"
import {
  friendlySyncError,
  lastVdirsyncerError,
  parseShow,
  syncInfoFromShow,
  syncTooltip,
  type SyncInfo,
} from "./syncStatus"

/**
 * Manual "sync now" for Google Calendar, via the same systemd unit the
 * 15-minute timer uses. systemd ensures only one sync runs at a time, logs
 * to the journal, and the run also resets the timer's countdown.
 */

const UNIT = "vdirsyncer.service"
const POLL_SECONDS = 30

export const [syncing, setSyncing] = createState(false)
export const [syncInfo, setSyncInfo] = createState<SyncInfo | null>(null)
export const [syncError, setSyncError] = createState<string | null>(null)
/** Ticks every POLL_SECONDS so "N min ago" stays current. */
const [now, setNow] = createState(Math.floor(Date.now() / 1000))

export const syncTooltipText = createComputed(() =>
  syncTooltip({ syncing: syncing(), info: syncInfo(), error: syncError() }, now()),
)

async function journalError(): Promise<string | null> {
  try {
    const out = await execAsync(["journalctl", "--user", "-u", UNIT, "-n", "40", "-o", "cat", "--no-pager"])
    return lastVdirsyncerError(out)
  } catch {
    return null
  }
}

/** Re-read the unit's state; also picks up timer-triggered syncs. */
export async function refreshSyncInfo() {
  try {
    const out = await execAsync([
      "systemctl", "--user", "show", UNIT, "--timestamp=unix",
      "-p", "ActiveState", "-p", "Result", "-p", "ExecMainExitTimestamp",
    ])
    const info = syncInfoFromShow(parseShow(out))
    setSyncInfo(info)
    if (!info.active) {
      if (info.result === "success") setSyncError(null)
      else if (info.lastExit !== null && !syncError.peek()) {
        // A timer run failed while we weren't looking.
        setSyncError(friendlySyncError((await journalError()) ?? `vdirsyncer ${info.result}`))
      }
    }
  } catch (e) {
    console.error(`sync: systemctl show failed: ${e}`)
  }
}

export async function syncNow() {
  if (syncing.peek()) return
  setSyncing(true)
  try {
    await execAsync(["systemctl", "--user", "start", "--wait", UNIT])
    setSyncError(null)
  } catch (e) {
    const systemctlMsg = e instanceof Error ? e.message : String(e)
    const detail = (await journalError()) ?? systemctlMsg
    // Start-limit refusals only show up in systemctl's own message.
    setSyncError(friendlySyncError(/too often|start-limit/i.test(systemctlMsg) ? systemctlMsg : detail))
    console.error(`sync: ${systemctlMsg.trim()}`)
  } finally {
    setSyncing(false)
    await refreshSyncInfo()
    // The file monitor usually catches the new files; this covers no-op syncs too.
    void refresh()
  }
}

export function startSyncPolling() {
  void refreshSyncInfo()
  GLib.timeout_add_seconds(GLib.PRIORITY_DEFAULT, POLL_SECONDS, () => {
    setNow(Math.floor(Date.now() / 1000))
    void refreshSyncInfo()
    return GLib.SOURCE_CONTINUE
  })
}
