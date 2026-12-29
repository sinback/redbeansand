/**
 * What a notification popup says, and whether anyone would see it.
 *
 * No I/O here, so it can be unit-tested. Popups are sent from ./notify.ts.
 */

/** Shown later than this after the event, a popup says when it was. */
export const LATE_SECONDS = 120

/** `at` is when the thing it's about happened. Both times are unix seconds. */
export function popupBody(body: string, at: number, now: number, formatTime: (unix: number) => string): string {
  const late = now - at > LATE_SECONDS ? `At ${formatTime(at)}` : ""
  return [body, late].filter(Boolean).join("\n")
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
