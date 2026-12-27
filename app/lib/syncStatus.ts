/**
 * Pure helpers for the vdirsyncer sync button: parsing `systemctl show`,
 * turning failures into short readable messages, and tooltip text.
 * The live store (systemd calls + state) is in ./sync.ts.
 */

export interface SyncInfo {
  /** The unit is running right now (manual or timer-triggered sync). */
  active: boolean
  /** systemd's Result= for the last run ("success", "exit-code", ...). */
  result: string
  /** Unix time the last run finished, or null if it never ran. */
  lastExit: number | null
}

/** Parse `systemctl show --timestamp=unix -p ...` output (KEY=value lines). */
export function parseShow(text: string): Record<string, string> {
  const fields: Record<string, string> = {}
  for (const line of text.split("\n")) {
    const i = line.indexOf("=")
    if (i > 0) fields[line.slice(0, i)] = line.slice(i + 1).trim()
  }
  return fields
}

export function syncInfoFromShow(fields: Record<string, string>): SyncInfo {
  const ts = /^@(\d+)$/.exec(fields.ExecMainExitTimestamp ?? "")
  return {
    active: ["active", "activating", "reloading"].includes(fields.ActiveState ?? ""),
    result: fields.Result ?? "",
    lastExit: ts ? Number(ts[1]) : null,
  }
}

/** Last "error:"/"critical:" line vdirsyncer logged, if any. */
export function lastVdirsyncerError(journal: string): string | null {
  const lines = journal
    .split("\n")
    .map((l) => l.trim())
    .filter((l) => /^(error|critical):/i.test(l))
  return lines.length ? lines[lines.length - 1] : null
}

/** Turn systemctl/vdirsyncer failure output into one short sentence. */
export function friendlySyncError(text: string): string {
  if (/invalid_grant|expired or revoked|Token has been expired/i.test(text)) {
    return "Google sign-in expired. Delete ~/.local/share/vdirsyncer/google_token and run `vdirsyncer discover`."
  }
  if (/attempted too often|start-limit/i.test(text)) {
    return "Synced too many times in a row; try again in a few seconds."
  }
  if (/name resolution|Network is unreachable|Cannot connect|ClientConnectorError|timed? ?out/i.test(text)) {
    return "Couldn't reach Google (offline?)."
  }
  const line = lastVdirsyncerError(text) ?? text.trim().split("\n").pop() ?? ""
  const msg = line.replace(/^(error|critical):\s*/i, "")
  return msg.length > 160 ? msg.slice(0, 157) + "…" : msg || "Sync failed."
}

export function relativeTime(secondsAgo: number): string {
  if (secondsAgo < 45) return "just now"
  const minutes = Math.round(secondsAgo / 60)
  if (minutes < 60) return `${minutes} min ago`
  const hours = Math.round(minutes / 60)
  if (hours < 24) return `${hours} h ago`
  const days = Math.round(hours / 24)
  return days === 1 ? "yesterday" : `${days} days ago`
}

export interface SyncState {
  syncing: boolean
  info: SyncInfo | null
  /** Friendly message for the most recent failure, cleared by a success. */
  error: string | null
}

export function syncTooltip(state: SyncState, nowUnix: number): string {
  if (state.syncing || state.info?.active) return "Syncing with Google Calendar…"
  const head = "Sync with Google Calendar now"
  if (state.error) return `${head}\nLast sync failed: ${state.error}`
  const last = state.info?.lastExit
  if (last == null) return `${head}\nNot synced yet this boot`
  return `${head}\nLast synced ${relativeTime(Math.max(0, nowUnix - last))} (syncs every ~15 min)`
}
