import GLib from "gi://GLib"
import { createState } from "ags"

/**
 * Shared wall clock. Ticks every second, but each tick re-reads the real
 * time, so the clock is correct right after resume from suspend (GLib
 * timeouts run on the monotonic clock, which stops while suspended; a
 * "wake me in N minutes" timer would come back late).
 *
 * `nowMinute` only changes when the minute does, so labels like "in 25 min"
 * don't re-render every second.
 */

function unixNow() {
  return Math.floor(GLib.get_real_time() / 1_000_000)
}

export const [now, setNow] = createState(unixNow())
export const [nowMinute, setNowMinute] = createState(Math.floor(unixNow() / 60) * 60)

let started = false
export function startClock() {
  if (started) return
  started = true
  GLib.timeout_add(GLib.PRIORITY_DEFAULT, 1000, () => {
    const t = unixNow()
    setNow(t)
    const minute = Math.floor(t / 60) * 60
    if (minute !== nowMinute.peek()) setNowMinute(minute)
    return GLib.SOURCE_CONTINUE
  })
}
