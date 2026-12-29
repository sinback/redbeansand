import GLib from "gi://GLib"

/**
 * The current time. Use these instead of GLib.DateTime.new_now_local() or
 * Date.now(), so screenshots and tests can stop the clock:
 *
 *   RBS_FREEZE_TIME=2026-03-10T12:47:35   (local time)
 */

/** Local "YYYY-MM-DDTHH:MM:SS" to unix seconds. Throws if malformed. */
export function parseFrozenTime(text: string): number {
  const m = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2}):(\d{2})$/.exec(text)
  const [y, mo, d, h, mi, s] = m ? m.slice(1).map(Number) : []
  const date = m && GLib.DateTime.new_local(y, mo, d, h, mi, s)
  if (!date) throw new Error(`RBS_FREEZE_TIME: expected YYYY-MM-DDTHH:MM:SS, got "${text}"`)
  return date.to_unix()
}

const frozenText = GLib.getenv("RBS_FREEZE_TIME")
const frozenAt = frozenText ? parseFrozenTime(frozenText) : null

export function unixNow(): number {
  return frozenAt ?? Math.floor(GLib.get_real_time() / 1_000_000)
}

export function formatTime(unix: number): string {
  return GLib.DateTime.new_from_unix_local(unix)!.format("%H:%M")!
}

export function nowLocal(): GLib.DateTime {
  return GLib.DateTime.new_from_unix_local(unixNow())!
}
