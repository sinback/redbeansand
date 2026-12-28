import GLib from "gi://GLib"

/**
 * Notices: the notifications redbeansand has sent, kept until dismissed.
 *
 * No I/O or reactive state here, so it can be unit-tested. The live side
 * (saving, dunst popups) is in ./notify.ts.
 */

export interface Notice {
  id: string
  title: string
  /** May be empty. */
  body: string
  /** When the thing it's about happened, unix seconds. */
  at: number
  /** Set when a timer finished: its id. The bean hops until these are dismissed. */
  finishedTimer?: string
}

/** Older ones drop off the end. */
export const MAX_NOTICES = 50

/** Newest first. */
export function addNotice(notices: Notice[], notice: Notice): Notice[] {
  return [notice, ...notices].slice(0, MAX_NOTICES)
}

/** Shown later than this after `at`, a popup says when it was. */
export const LATE_SECONDS = 120

export function popupBody(n: Notice, now: number, formatTime: (unix: number) => string): string {
  const late = now - n.at > LATE_SECONDS ? `At ${formatTime(n.at)}` : ""
  return [n.body, late].filter(Boolean).join("\n")
}

/** "22:31" today, "Sat 22:31" within a week, else "Dec 20". */
export function noticeTime(at: number, now: number): string {
  const then = GLib.DateTime.new_from_unix_local(at)!
  const today = GLib.DateTime.new_from_unix_local(now)!
  if (then.format("%F") === today.format("%F")) return then.format("%H:%M")!
  return then.format(now - at < 6 * 86400 ? "%a %H:%M" : "%b %-d")!
}

/**
 * Whether a popup would be seen, from `hyprctl -j monitors` and
 * `hyprctl -j locked`. With the lid closed Hyprland has no real monitor, only a
 * stand-in called FALLBACK.
 */
export function screenVisible(monitorsJson: string, lockedJson: string): boolean {
  const monitors: any[] = JSON.parse(monitorsJson)
  return !JSON.parse(lockedJson).locked && monitors.some((m) => m.name !== "FALLBACK" && m.dpmsStatus)
}

function isNotice(v: any): v is Notice {
  return (
    typeof v?.id === "string" &&
    typeof v.title === "string" &&
    typeof v.body === "string" &&
    Number.isFinite(v.at) &&
    (v.finishedTimer === undefined || typeof v.finishedTimer === "string")
  )
}

/** Parse the notices file (null = no file). Never throws; bad entries are dropped. */
export function parseNotices(text: string | null): { notices: Notice[]; warning?: string } {
  if (text === null || text.trim() === "") return { notices: [] }
  let raw: any
  try {
    raw = JSON.parse(text)
  } catch (e) {
    return { notices: [], warning: `not valid JSON: ${e}` }
  }
  if (!Array.isArray(raw?.notices)) return { notices: [], warning: "no notices list" }
  const notices = raw.notices.filter(isNotice)
  const dropped = raw.notices.length - notices.length
  return { notices, warning: dropped ? `ignored ${dropped} invalid notice(s)` : undefined }
}

export function serializeNotices(notices: Notice[]): string {
  return JSON.stringify({ notices }, null, 2) + "\n"
}
