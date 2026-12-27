/**
 * Pure helpers for "in X hours" style labels on calendar events.
 */

/** Only label events starting within this many hours. */
export const SOON_HOURS = 12

export type TimingState = "past" | "ongoing" | "soon" | "later"

export interface Timing {
  state: TimingState
  /** Short label like "in 25 min" or "now · 20 min left"; null when nothing to say. */
  label: string | null
}

/**
 * Compact duration: "<1 min", "25 min", "1 h", "1 h 10 min", "3 h", "26 h", "3 days".
 * Minutes round up so "in 1 min" doesn't show while 59 s remain as "in 0 min".
 * From 3 h on, minutes are dropped and hours round to the nearest whole hour.
 * From 48 h on, whole days.
 */
export function formatDuration(seconds: number): string {
  if (seconds < 60) return "<1 min"
  const totalMinutes = Math.ceil(seconds / 60)
  if (totalMinutes < 60) return `${totalMinutes} min`
  if (totalMinutes < 180) {
    const h = Math.floor(totalMinutes / 60)
    const m = totalMinutes % 60
    return m === 0 ? `${h} h` : `${h} h ${m} min`
  }
  const hours = Math.round(totalMinutes / 60)
  if (hours < 48) return `${hours} h`
  return `${Math.round(hours / 24)} days`
}

/** Where a timed event stands relative to `now` (all unix seconds). */
export function eventTiming(start: number, end: number, now: number, allDay: boolean): Timing {
  if (allDay) return { state: now >= end ? "past" : "later", label: null }
  if (now >= end) return { state: "past", label: null }
  if (now >= start) return { state: "ongoing", label: `now · ${formatDuration(end - now)} left` }
  const until = start - now
  if (until <= SOON_HOURS * 3600) return { state: "soon", label: `in ${formatDuration(until)}` }
  return { state: "later", label: null }
}

/**
 * Pick the event to show as "Up next": an ongoing timed event if any (the one
 * that started most recently), else the next timed event to start. All-day
 * events are skipped.
 */
export function nextEvent<T extends { start: number; end: number; allDay: boolean }>(
  events: T[],
  now: number,
): T | null {
  const timed = events.filter((e) => !e.allDay && e.end > now)
  const ongoing = timed.filter((e) => e.start <= now).sort((a, b) => b.start - a.start)
  if (ongoing.length) return ongoing[0]
  const upcoming = timed.filter((e) => e.start > now).sort((a, b) => a.start - b.start)
  return upcoming[0] ?? null
}
